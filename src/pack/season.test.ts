import { describe, expect, it } from 'vitest';
import { testSpecies } from '../identify/test-species';
import { bestRun, monthlyPresence, monthsAround, seasonMean } from './season';

describe('season of a species', () => {
  const redwing = testSpecies(
    'redwing',
    Array.from({ length: 48 }, (_, week) => (week < 12 || week >= 40 ? 0.8 : 0.05)),
  );

  it('takes each month’s best week', () => {
    expect(monthlyPresence(redwing)).toEqual([
      0.8, 0.8, 0.8, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.8, 0.8,
    ]);
  });

  it('names the months it is around', () => {
    expect(monthsAround(redwing)).toEqual([0, 1, 2, 10, 11]);
    expect(monthsAround(testSpecies('tree', 1))).toHaveLength(12);
  });
});

describe('presence over a season', () => {
  // Arrives in week 17 (early May): absent before, 0.9 after
  const oriole = Array.from({ length: 48 }, (_, i) => (i + 1 >= 17 && i + 1 <= 32 ? 0.9 : 0));
  const spring = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

  it('averages the season’s weeks', () => {
    expect(seasonMean(oriole, spring)).toBeCloseTo(0.3);
  });

  it('takes the best run of weeks, so a late arrival counts at its peak', () => {
    expect(bestRun(oriole, spring, 4)).toBeCloseTo(0.9);
    expect(bestRun(oriole, [16, 17], 4)).toBeCloseTo(0.45);
  });
});
