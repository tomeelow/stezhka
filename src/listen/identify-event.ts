import { CALIBRATION } from '../config/calibration.ts';
import { DECISION, PRIOR } from '../config/identify.ts';
import { identify, type EvidenceScore, type IdentifyResult } from '../identify/identify.ts';
import type { Clue, EvidenceRef, HelpHint } from '../identify/types';
import type { Species } from '../pack/schema';
import { taxonIdOf, type Heard } from './events.ts';
import type { Measurement } from './measure.ts';

/** What Listen gathered about one sound event, in session seconds. */
export interface EventEvidence {
  startS: number;
  endS: number;
  heard: readonly Heard[];
  /** Measured on the event's own audio; its times count from the event's start */
  measurement: Measurement | null;
}

/** The saved clip the clues point into, and where it starts in the session. */
export interface ClipBase {
  evidenceId: string;
  startS: number;
}

const tenth = (s: number) => Math.round(s * 10) / 10;

/**
 * One event through the shared scorer. Every clue points at a stretch of the clip: where
 * this candidate matched best, and what was measured in the song (its band, phrases and
 * beat), so the listener can hear for themselves what the answer rests on.
 */
export function identifyEvent(
  event: EventEvidence,
  clip: ClipBase,
  labels: readonly { sci: string }[],
  when: { observedAt: string; timeZone: string },
  speciesById: (id: string) => Species | null,
): IdentifyResult {
  const span = (startS: number, endS: number, band: Measurement | null = null): EvidenceRef => ({
    type: 'clipSpan',
    evidenceId: clip.evidenceId,
    startS: tenth(Math.max(0, startS - clip.startS)),
    endS: tenth(endS - clip.startS),
    lowHz: band?.lowHz ?? null,
    highHz: band?.highHz ?? null,
  });

  const measured: Clue[] = [];
  const m = event.measurement;
  if (m) {
    const first = m.phrases[0];
    const last = m.phrases.at(-1);
    const from = event.startS + (first?.startS ?? 0);
    const to = event.startS + (last?.endS ?? event.endS - event.startS);
    measured.push({
      message: 'clue.songBand',
      values: { lowKhz: m.lowHz / 1000, highKhz: m.highHz / 1000 },
      evidence: span(from, to, m),
    });
    measured.push({
      message: 'clue.phrases',
      values: { count: m.phrases.length, seconds: tenth(to - from) },
      evidence: span(from, to),
    });
    if (m.repeatEveryS !== null)
      measured.push({
        message: 'clue.repeats',
        values: { seconds: m.repeatEveryS },
        evidence: span(from, to),
      });
  }

  const scores: EvidenceScore[] = event.heard.map((heard) => {
    const clues: Clue[] = [
      {
        message: 'clue.bestMatch',
        values: {},
        evidence: span(heard.best.startS, heard.best.endS),
      },
    ];
    if (heard.matched >= 2)
      clues.push({
        message: 'clue.matchedWindows',
        values: { count: heard.matched },
        evidence: span(event.startS, event.endS),
      });
    return {
      taxonId: taxonIdOf(labels[heard.label]?.sci ?? `unknown ${String(heard.label)}`),
      score: heard.score,
      clues: [...clues, ...measured],
    };
  });

  const whatWouldHelp: HelpHint[] = [{ message: 'hint.moreSong', values: {} }];
  if (!m) whatWouldHelp.push({ message: 'hint.quieter', values: {} });

  return identify(
    {
      scores,
      observedAt: when.observedAt,
      timeZone: when.timeZone,
      calibration: CALIBRATION.listen,
      whatWouldHelp,
    },
    speciesById,
    { prior: PRIOR, decision: DECISION },
  );
}
