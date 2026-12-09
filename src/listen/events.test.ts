import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { LISTEN } from '../config/listen';
import { birdHits, birdMask, EventTracker, heardIn, taxonIdOf, type WindowResult } from './events';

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
