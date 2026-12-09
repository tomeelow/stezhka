import type { ListenConfig } from '../config/listen';
import { topScores, type Scored } from './birdnet.ts';

/**
 * From BirdNET's window scores to sound events: stretches of a session where birds sang,
 * each identified as one find. Pure, and shared by the app and the evaluation-set builder,
 * so both aggregate a recording's windows the same way.
 */

/** One 3 s window: the birds BirdNET heard in it, best first. Times in session seconds. */
export interface WindowResult {
  startS: number;
  endS: number;
  hits: Scored[];
}

export interface SoundEvent {
  id: string;
  startS: number;
  endS: number;
  windows: WindowResult[];
}

/** For each BirdNET class, whether it is a bird: noise, frogs and insects wait for later. */
export function birdMask(labels: readonly { group: string }[]): Uint8Array {
  return Uint8Array.from(labels, (label) => (label.group === 'Aves' ? 1 : 0));
}

export function birdHits(
  scores: ArrayLike<number>,
  birds: Uint8Array,
  cfg: Pick<ListenConfig, 'candidatesPerWindow' | 'candidateFloor'>,
): Scored[] {
  const masked = Float32Array.from({ length: scores.length }, (_, i) =>
    birds[i] ? (scores[i] ?? 0) : 0,
  );
  return topScores(masked, cfg.candidatesPerWindow, cfg.candidateFloor);
}

/** The pack's id for a BirdNET class: its Latin name in kebab case. */
export function taxonIdOf(latin: string): string {
  return latin.trim().toLowerCase().replace(/\s+/g, '-');
}

/**
 * Groups windows into events as they arrive. A window with birdsong extends the open event
 * when it overlaps or follows it closely, unless the event would grow past `maxEventS`;
 * a quiet window closes it.
 */
export class EventTracker {
  private open: SoundEvent | null = null;
  private count = 0;
  private readonly cfg: Pick<ListenConfig, 'detectScore' | 'hopS' | 'maxEventS'>;

  constructor(cfg: Pick<ListenConfig, 'detectScore' | 'hopS' | 'maxEventS'>) {
    this.cfg = cfg;
  }

  /** The events this window changed: one that closed, one that opened or grew, or both. */
  push(window: WindowResult): { closed: SoundEvent | null; current: SoundEvent | null } {
    const singing = (window.hits[0]?.score ?? 0) >= this.cfg.detectScore;
    const open = this.open;
    if (!singing) return { closed: this.finish(), current: null };
    if (
      open &&
      window.startS <= open.endS + this.cfg.hopS &&
      window.endS - open.startS <= this.cfg.maxEventS
    ) {
      open.endS = window.endS;
      open.windows.push(window);
      return { closed: null, current: open };
    }
    const closed = this.finish();
    this.open = {
      id: `event-${String(++this.count)}`,
      startS: window.startS,
      endS: window.endS,
      windows: [window],
    };
    return { closed, current: this.open };
  }

  /** Closes the open event, if any, and returns it. */
  finish(): SoundEvent | null {
    const open = this.open;
    this.open = null;
    return open;
  }
}

/** One class's case in an event: its best score, and where it matched. */
export interface Heard {
  label: number;
  score: number;
  /** Windows where it reached the detection score */
  matched: number;
  best: { startS: number; endS: number };
}

/** The classes heard in an event's windows, by their best score, at most `max`. */
export function heardIn(
  windows: readonly WindowResult[],
  detectScore: number,
  max: number,
): Heard[] {
  const byLabel = new Map<number, Heard>();
  for (const window of windows) {
    for (const { index, score } of window.hits) {
      const seen = byLabel.get(index);
      const span = { startS: window.startS, endS: window.endS };
      if (!seen) {
        byLabel.set(index, {
          label: index,
          score,
          matched: score >= detectScore ? 1 : 0,
          best: span,
        });
        continue;
      }
      if (score >= detectScore) seen.matched++;
      if (score > seen.score) {
        seen.score = score;
        seen.best = span;
      }
    }
  }
  return [...byLabel.values()].sort((a, b) => b.score - a.score).slice(0, max);
}
