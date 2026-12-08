import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { birdnetWeek, topScores, windowStarts } from './birdnet';

describe('birdnetWeek', () => {
  test.each([
    [new Date(2027, 0, 1), 1],
    [new Date(2027, 0, 8), 2],
    [new Date(2027, 0, 22), 4],
    [new Date(2027, 0, 31), 4],
    [new Date(2027, 1, 1), 5],
    [new Date(2026, 11, 8), 46],
    [new Date(2026, 11, 31), 48],
  ])('%s is week %i', (date, week) => {
    expect(birdnetWeek(date)).toBe(week);
  });

  test('stays within 1–48 and never goes back within a year', () => {
    fc.assert(
      fc.property(fc.integer({ min: 0, max: 363 }), (day) => {
        const a = birdnetWeek(new Date(2027, 0, 1 + day));
        const b = birdnetWeek(new Date(2027, 0, 2 + day));
        expect(a).toBeGreaterThanOrEqual(1);
        expect(b).toBeLessThanOrEqual(48);
        expect(b).toBeGreaterThanOrEqual(a);
      }),
    );
  });
});

describe('topScores', () => {
  test('keeps the best k at or above the threshold, best first', () => {
    expect(topScores([0.1, 0.9, 0.5, 0.35, 0.34], 3, 0.35)).toEqual([
      { index: 1, score: 0.9 },
      { index: 2, score: 0.5 },
      { index: 3, score: 0.35 },
    ]);
  });

  test('returns nothing when nothing reaches the threshold', () => {
    expect(topScores([0.1, 0.2], 5, 0.5)).toEqual([]);
  });
});

describe('windowStarts', () => {
  test('covers whole windows only', () => {
    expect(windowStarts(10, 4, 3)).toEqual([0, 3, 6]);
    expect(windowStarts(3, 4, 1)).toEqual([]);
  });
});
