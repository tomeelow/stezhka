import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { LISTEN } from '../config/listen';
import {
  birdHits,
  birdMask,
  EventTracker,
  heardIn,
  mainSinger,
  ownHits,
  singers,
  taxonIdOf,
  type SoundEvent,
  type WindowResult,
} from './events';

const at = (startS: number, hits: [number, number][]): WindowResult => ({
  startS,
  endS: startS + 3,
  hits: hits.map(([index, score]) => ({ index, score })),
});
const SONG = 0.8;
const QUIET = 0.1;

describe('birdHits', () => {
  test('keeps birds only, best first, above the floor', () => {
    const birds = birdMask([
      { group: 'Aves' },
      { group: 'Anthropogenic' },
      { group: 'Aves' },
      { group: 'Aves' },
    ]);
    const hits = birdHits([0.5, 0.99, 0.7, 0.001], birds, LISTEN);
    expect(hits).toEqual([
      { index: 2, score: expect.closeTo(0.7, 5) as number },
      { index: 0, score: 0.5 },
    ]);
  });
});

test('taxonIdOf turns a Latin name into a pack id', () => {
  expect(taxonIdOf('Parus major')).toBe('parus-major');
  expect(taxonIdOf(' Dendrocopos  major ')).toBe('dendrocopos-major');
});

describe('EventTracker', () => {
  test('overlapping windows of song make one event; a quiet window closes it', () => {
    const tracker = new EventTracker(LISTEN);
    expect(tracker.push(at(0, [[1, QUIET]]))).toEqual({ closed: null, current: null });
    const first = tracker.push(at(1.5, [[1, SONG]])).current;
    tracker.push(at(3, [[1, SONG]]));
    const { closed, current } = tracker.push(at(4.5, [[1, QUIET]]));
    expect(current).toBeNull();
    expect(closed?.id).toBe(first?.id);
    expect(closed).toMatchObject({ startS: 1.5, endS: 6 });
    expect(closed?.windows).toHaveLength(2);
  });

  test('a skipped window does not split an event', () => {
    const tracker = new EventTracker(LISTEN);
    const first = tracker.push(at(0, [[1, SONG]])).current;
    expect(tracker.push(at(4.5, [[1, SONG]])).current?.id).toBe(first?.id);
  });

  test('a gap longer than a hop starts a new event', () => {
    const tracker = new EventTracker(LISTEN);
    tracker.push(at(0, [[1, SONG]]));
    const { closed, current } = tracker.push(at(6, [[1, SONG]]));
    expect(closed?.endS).toBe(3);
    expect(current?.startS).toBe(6);
  });

  test('no event outgrows maxEventS, however long the chorus', () => {
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 200 }), (windows) => {
        const tracker = new EventTracker(LISTEN);
        const events = new Set<string>();
        for (let i = 0; i < windows; i++) {
          const { current } = tracker.push(at(i * LISTEN.hopS, [[1, SONG]]));
          if (current) {
            expect(current.endS - current.startS).toBeLessThanOrEqual(LISTEN.maxEventS);
            events.add(current.id);
          }
        }
        expect(tracker.finish()).not.toBeNull();
        expect(events.size).toBeGreaterThanOrEqual(
          Math.ceil((windows * LISTEN.hopS) / LISTEN.maxEventS),
        );
      }),
    );
  });
});

describe('heardIn', () => {
  test('each class once, by its best score, with where it matched', () => {
    const heard = heardIn(
      [
        at(0, [
          [1, 0.5],
          [2, 0.3],
        ]),
        at(1.5, [
          [2, 0.9],
          [1, 0.4],
        ]),
        at(3, [[1, 0.1]]),
      ],
      LISTEN.detectScore,
      5,
    );
    expect(heard).toEqual([
      { label: 2, score: 0.9, matched: 2, best: { startS: 1.5, endS: 4.5 } },
      { label: 1, score: 0.5, matched: 2, best: { startS: 0, endS: 3 } },
    ]);
  });

  test('keeps at most `max`', () => {
    const hits: [number, number][] = [
      [1, 0.9],
      [2, 0.8],
      [3, 0.7],
    ];
    expect(heardIn([at(0, hits)], LISTEN.detectScore, 2).map((h) => h.label)).toEqual([1, 2]);
  });
});

describe('singers', () => {
  /** An event from rows of [label, score] per window, windows 1.5 s apart */
  const event = (rows: [number, number][][]): SoundEvent => {
    const windows = rows.map((hits, i) => at(i * 1.5, hits));
    return {
      id: 'event-1',
      startS: 0,
      endS: windows.at(-1)?.endS ?? 3,
      windows,
    };
  };
  const span = (from: number, to: number, label: number, score = SONG) =>
    Array.from({ length: 8 }, (_, i): [number, number][] =>
      i >= from && i <= to ? [[label, score]] : [],
    );
  const both = (a: [number, number][][], b: [number, number][][]) =>
    a.map((hits, i) => [...hits, ...(b[i] ?? [])]);

  test('one bird is one singer, the whole event', () => {
    const found = singers(event(span(0, 7, 1)), LISTEN);
    expect(found).toHaveLength(1);
    expect(found[0]).toMatchObject({ id: 'event-1-1', startS: 0, endS: 13.5, others: [] });
  });

  test('two birds that start and stop apart are two singers, each without the other', () => {
    const found = singers(event(both(span(0, 4, 1), span(3, 7, 2))), LISTEN);
    expect(found.map((s) => s.id)).toEqual(['event-1-1', 'event-1-2']);
    expect(found[0]).toMatchObject({ startS: 0, endS: 9, others: [2] });
    expect(found[1]).toMatchObject({ startS: 4.5, endS: 13.5, others: [1] });
    const second = found[1];
    if (!second) throw new Error('no second singer');
    expect(ownHits(second).flatMap((w) => w.hits.map((h) => h.index))).not.toContain(1);
  });

  test('a second reading inside one bird’s song is the same sound, not another bird', () => {
    const found = singers(event(both(span(0, 7, 1), span(2, 4, 2, 0.4))), LISTEN);
    expect(found).toHaveLength(1);
    expect(found[0]?.others).toEqual([]);
  });

  test('two birds singing in step stay one sound: the windows can’t part them', () => {
    expect(singers(event(both(span(0, 7, 1), span(0, 7, 2))), LISTEN)).toHaveLength(1);
  });

  test('a singer keeps its id as the event grows and another joins', () => {
    const early = singers(event(span(0, 3, 1).slice(0, 4)), LISTEN);
    const later = singers(event(both(span(0, 3, 1), span(3, 7, 2))), LISTEN);
    expect(later[0]?.id).toBe(early[0]?.id);
    expect(later).toHaveLength(2);
  });

  test('every bird heard in the event belongs to exactly one singer', () => {
    const rows = fc.array(
      fc.array(
        fc.tuple(fc.integer({ min: 0, max: 4 }), fc.double({ min: 0, max: 1, noNaN: true })),
        {
          maxLength: 3,
        },
      ),
      { minLength: 1, maxLength: 10 },
    );
    fc.assert(
      fc.property(rows, (windows) => {
        const e = event(windows);
        const found = singers(e, LISTEN);
        const detected = new Set(
          e.windows.flatMap((w) =>
            w.hits.filter((h) => h.score >= LISTEN.detectScore).map((h) => h.index),
          ),
        );
        for (const label of detected) {
          const owners = found.filter(
            (s) =>
              !s.others.includes(label) &&
              s.windows.some((w) => w.hits.some((h) => h.index === label)),
          );
          expect(owners).toHaveLength(1);
        }
        for (const s of found) expect(s.windows.every((w) => e.windows.includes(w))).toBe(true);
      }),
    );
  });
});

describe('mainSinger', () => {
  const windows = (rows: [number, number][][]): SoundEvent => {
    const list = rows.map((hits, i) => at(i * 1.5, hits));
    return { id: 'rec', startS: 0, endS: list.at(-1)?.endS ?? 3, windows: list };
  };

  test('is the singer heard in the most windows, whatever its label', () => {
    // Label 2 sings windows 0–1, label 1 windows 1–6: label 1 is the recording's bird
    const rows: [number, number][][] = [
      [[2, SONG]],
      [
        [2, SONG],
        [1, SONG],
      ],
      [[1, SONG]],
      [[1, SONG]],
      [[1, SONG]],
      [[1, SONG]],
      [[1, SONG]],
    ];
    expect(mainSinger(singers(windows(rows), LISTEN), LISTEN)?.id).toBe('rec-1');
  });

  test('is none when nothing sang', () => {
    expect(mainSinger([], LISTEN)).toBeNull();
  });
});
