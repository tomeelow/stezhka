import type { DecisionConfig, PriorConfig } from '../config/identify';
import type { Species } from '../pack/schema';
import { calibrate, type Calibration } from './calibrate.ts';
import { decide, type Scored } from './decide.ts';
import { placeAndSeason } from './prior.ts';
import type { Clue, HelpHint, Identification } from './types';
import { packWeek } from './week.ts';

/** What a sense's identifier says about one species, with the clues from this evidence */
export interface EvidenceScore {
  /** A pack id, or the identifier's own label for a species the pack doesn't have */
  taxonId: string;
  /** The identifier's raw score in 0..1; not a probability until calibrated and normalised */
  score: number;
  /**
   * How well the user's own observations fit this species, as a likelihood (1 when they
   * fit or there are none; below 1 for each that doesn't). Applied after calibration.
   */
  likelihood?: number;
  clues: Clue[];
}

export interface IdentifyInput {
  scores: readonly EvidenceScore[];
  observedAt: string;
  timeZone: string;
  calibration: Calibration;
  /** What the sense would ask for if the answer is "I don't know" */
  whatWouldHelp: readonly HelpHint[];
}

export interface IdentifyResult {
  identification: Identification;
  /** Species the identifier named that don't live in the region, so the UI can say so */
  ruledOut: { taxonId: string; reason: 'region' }[];
}

/** The one scorer: the app and `scripts/eval` both run every identification through here. */
export function identify(
  input: IdentifyInput,
  speciesById: (id: string) => Species | null,
  cfg: { prior: PriorConfig; decision: DecisionConfig },
): IdentifyResult {
  const week = packWeek(input.observedAt, input.timeZone);
  const scored: Scored[] = [];
  const ruledOut: IdentifyResult['ruledOut'] = [];
  for (const evidence of input.scores) {
    const prior = placeAndSeason(speciesById(evidence.taxonId), week, cfg.prior);
    if (prior.status === 'ruledOut') {
      ruledOut.push({ taxonId: evidence.taxonId, reason: prior.reason });
      continue;
    }
    scored.push({
      taxonId: evidence.taxonId,
      weight:
        calibrate(evidence.score, input.calibration) * prior.weight * (evidence.likelihood ?? 1),
      clues: [prior.clue, ...evidence.clues],
    });
  }
  return { identification: decide(scored, input.whatWouldHelp, cfg.decision), ruledOut };
}
