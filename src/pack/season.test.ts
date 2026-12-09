import { describe, expect, it } from 'vitest';
import { testSpecies } from '../identify/test-species';
import { monthlyPresence, monthsAround } from './season';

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
