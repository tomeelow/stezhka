import { CALIBRATION } from '../config/calibration.ts';
import { DECISION, PRIOR } from '../config/identify.ts';
import type { SnapConfig } from '../config/snap';
import { identify, type EvidenceScore, type IdentifyResult } from '../identify/identify.ts';
import type { Clue, Evidence, HelpHint } from '../identify/types';
import {
  KEY_QUESTIONS,
  PLANT_KEY,
  taxonIdOf,
  type KeyAnswer,
  type KeyQuestion,
  type Species,
} from '../pack/schema.ts';

/**
 * Snap's scoring: Pl@ntNet's look at the photo, the winter tree key's answers, or both,
 * through the shared scorer. Pure, so it is tested without a network or a camera.
 */

export type Answers = { [Q in KeyQuestion]?: KeyAnswer<Q> };

/** One select option per answer in the messages: `budsOpposite`, `barkPeeling` */
export type AnswerId = { [Q in KeyQuestion]: `${Q}${Capitalize<KeyAnswer<Q>>}` }[KeyQuestion];
export function answerId(question: KeyQuestion, answer: KeyAnswer): AnswerId {
  // A question and one of its answers always spell an AnswerId (tested over PLANT_KEY)
  return `${question}${answer.charAt(0).toUpperCase()}${answer.slice(1)}` as AnswerId;
}

/** The answers of one question, typed (PLANT_KEY's tuples differ per question) */
export function answersTo(question: KeyQuestion): readonly KeyAnswer[] {
  return PLANT_KEY[question];
}

const observationId = (question: KeyQuestion) => `key-${question}`;

/** The answers as evidence kept with the find. */
export function keyEvidence(answers: Answers): Evidence[] {
  return KEY_QUESTIONS.flatMap((question) => {
    const answer = answers[question];
    return answer === undefined
      ? []
      : [{ id: observationId(question), type: 'observation' as const, question, answer }];
  });
}

/**
 * How well the answers fit a species: a clue for each answer its key speaks to, and the
 * misread rate for each that doesn't fit. A question the species doesn't list says nothing.
 */
export function keyFit(
  species: Species | null,
  answers: Answers,
  cfg: Pick<SnapConfig, 'misread'>,
): { likelihood: number; clues: Clue[] } {
  let likelihood = 1;
  const clues: Clue[] = [];
  for (const question of KEY_QUESTIONS) {
    const answer: KeyAnswer | undefined = answers[question];
    const fitting: readonly string[] | undefined = species?.key?.[question];
    if (answer === undefined || fitting === undefined) continue;
    const fits = fitting.includes(answer);
    if (!fits) likelihood *= cfg.misread;
    clues.push({
      message: fits ? 'clue.keyFits' : 'clue.keyMisfits',
      values: { answer: answerId(question, answer) },
      evidence: { type: 'observation', evidenceId: observationId(question) },
    });
  }
  return { likelihood, clues };
}

export interface PlantnetResult {
  latin: string;
  score: number;
}

export interface SnapInput {
  answers: Answers;
  photoEvidenceId: string;
  /** Null until Pl@ntNet has looked (offline, or waiting in the queue) */
  plantnet: readonly PlantnetResult[] | null;
  observedAt: string;
  timeZone: string;
}

export function identifySnap(
  input: SnapInput,
  trees: readonly Species[],
  speciesById: (id: string) => Species | null,
  cfg: SnapConfig,
): IdentifyResult {
  const answered = keyEvidence(input.answers).length > 0;
  let scores: EvidenceScore[];
  if (input.plantnet === null) {
    // The key alone: every tree starts level, and only the answers move them
    scores = answered
      ? trees.map((species) => ({
          taxonId: species.id,
          score: cfg.keyOnlyScore,
          ...keyFit(species, input.answers, cfg),
        }))
      : [];
  } else {
    scores = input.plantnet.slice(0, cfg.maxResults).map(({ latin, score }) => {
      const taxonId = taxonIdOf(latin);
      const fit = keyFit(speciesById(taxonId), input.answers, cfg);
      const photo: Clue = {
        message: 'clue.photoMatch',
        values: {},
        evidence: { type: 'photo', evidenceId: input.photoEvidenceId },
      };
      return { taxonId, score, likelihood: fit.likelihood, clues: [photo, ...fit.clues] };
    });
  }

  const hint = (message: HelpHint['message']): HelpHint => ({ message, values: {} });
  const whatWouldHelp =
    input.plantnet === null
      ? [hint('hint.waitingForSignal'), ...(answered ? [] : [hint('hint.answerKey')])]
      : [hint('hint.closerPhoto'), hint('hint.otherPart')];

  return identify(
    {
      scores,
      observedAt: input.observedAt,
      timeZone: input.timeZone,
      calibration: CALIBRATION.snap,
      whatWouldHelp,
    },
    speciesById,
    { prior: PRIOR, decision: DECISION },
  );
}
