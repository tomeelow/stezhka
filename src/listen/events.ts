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

export { taxonIdOf } from '../pack/schema.ts';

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

/** One bird's part of an event: the span it sang, and the birds heard as other singers. */
export interface Singer {
  /** The event's id and the label that sang first: stable while the event grows */
  id: string;
  startS: number;
  endS: number;
  windows: WindowResult[];
  /** Labels that are separate singers in the same event: not candidates for this one */
  others: number[];
}

/**
 * Splits an event into its singers. Each bird that reaches the detection score is matched
 * to the windows where it did; birds whose windows nest or mostly coincide are one sound
 * (one bird, or one bird read two ways), and the rest are separate singers. Two birds that
 * start and stop together stay one sound: 3 s windows can't tell them apart.
 */
export function singers(
  event: SoundEvent,
  cfg: Pick<ListenConfig, 'detectScore' | 'sameSoundOverlap'>,
): Singer[] {
  const matched = new Map<number, Set<number>>();
  event.windows.forEach((window, at) => {
    for (const { index, score } of window.hits) {
      if (score >= cfg.detectScore) matched.set(index, (matched.get(index) ?? new Set()).add(at));
    }
  });
  const labels = [...matched.keys()];
  if (labels.length <= 1) {
    return [{ ...event, id: `${event.id}-${String(labels[0] ?? 'song')}`, others: [] }];
  }

  const group = new Map(labels.map((label) => [label, label]));
  const root = (label: number): number => {
    const up = group.get(label) ?? label;
    return up === label ? label : root(up);
  };
  const sameSound = (a: Set<number>, b: Set<number>) => {
    const shared = [...a].filter((at) => b.has(at)).length;
    return (
      shared === a.size ||
      shared === b.size ||
      shared / (a.size + b.size - shared) >= cfg.sameSoundOverlap
    );
  };
  for (const [i, a] of labels.entries()) {
    for (const b of labels.slice(i + 1)) {
      const [setA, setB] = [matched.get(a), matched.get(b)];
      if (setA && setB && sameSound(setA, setB)) group.set(root(b), root(a));
    }
  }

  const groups = new Map<number, number[]>();
  for (const label of labels) groups.set(root(label), [...(groups.get(root(label)) ?? []), label]);
  const first = (label: number) => Math.min(...(matched.get(label) ?? []));
  return [...groups.values()]
    .map((members) => {
      const at = members.flatMap((label) => [...(matched.get(label) ?? [])]);
      const windows = event.windows.slice(Math.min(...at), Math.max(...at) + 1);
      const anchor = members.toSorted((a, b) => first(a) - first(b) || a - b)[0] ?? 0;
      return {
        id: `${event.id}-${String(anchor)}`,
        startS: windows[0]?.startS ?? event.startS,
        endS: windows.at(-1)?.endS ?? event.endS,
        windows,
        others: labels.filter((label) => !members.includes(label)),
      };
    })
    .sort((a, b) => a.startS - b.startS);
}

/** A singer's windows without the birds that sang as others beside it */
export function ownHits(singer: Singer): WindowResult[] {
  return singer.windows.map((window) => ({
    ...window,
    hits: window.hits.filter((hit) => !singer.others.includes(hit.index)),
  }));
}

/**
 * The singer heard longest: the windows where one of its own birds reached the detection
 * score, then its best score. What an evaluation recording is of, chosen without its label.
 */
export function mainSinger(
  found: readonly Singer[],
  cfg: Pick<ListenConfig, 'detectScore'>,
): Singer | null {
  const windows = (s: Singer) =>
    ownHits(s).filter((w) => (w.hits[0]?.score ?? 0) >= cfg.detectScore).length;
  const best = (s: Singer) => Math.max(0, ...ownHits(s).flatMap((w) => w.hits.map((h) => h.score)));
  return found.toSorted((a, b) => windows(b) - windows(a) || best(b) - best(a))[0] ?? null;
}
