import { describe, expect, it } from 'vitest';
import { report, type Outcome } from './metrics';
import type { Clue } from './types';

const clue: Clue = {
  message: 'clue.seasonUsual',
  values: {},
  evidence: { type: 'prior', reason: 'season' },
};
const answer = (truth: string | null, ...ranked: [string, number][]): Outcome => ({
  truth,
  identification: {
    status: 'candidates',
    candidates: ranked.map(([taxonId, probability]) => ({ taxonId, probability, clues: [clue] })),
    somethingElse: 1 - ranked.reduce((t, [, p]) => t + p, 0),
  },
});
const dontKnow = (truth: string | null): Outcome => ({
  truth,
  identification: { status: 'unknown', whatWouldHelp: [] },
});

describe('report', () => {
  const outcomes = [
    answer('a', ['a', 0.85], ['b', 0.1]),
    answer('b', ['a', 0.85], ['b', 0.1]),
    answer('c', ['a', 0.85]),
    answer(null, ['a', 0.85]),
    dontKnow('a'),
  ];
  const r = report(outcomes);

  it('counts "I don\'t know" as a miss for top-1 and top-3, and as unanswered', () => {
    expect(r.top1).toBeCloseTo(1 / 5);
    expect(r.top3).toBeCloseTo(2 / 5);
    expect(r.answered).toBeCloseTo(4 / 5);
    expect(r.accuracyWhenAnswering).toBeCloseTo(1 / 4);
  });

  it('measures calibration error over the answered items', () => {
    // All four answers say 85% and one in four is right
    expect(r.calibrationError).toBeCloseTo(0.6);
    expect(r.reliability[8]).toMatchObject({ count: 4, accuracy: 0.25 });
  });

  it('finds no calibration error when confidence matches accuracy', () => {
    const honest = [
      answer('a', ['a', 0.75]),
      answer('a', ['a', 0.75]),
      answer('a', ['a', 0.75]),
      answer('x', ['a', 0.75]),
    ];
    expect(report(honest).calibrationError).toBeCloseTo(0);
  });

  it("reports nothing it can't know when nothing was answered", () => {
    expect(report([dontKnow('a')])).toMatchObject({
      answered: 0,
      accuracyWhenAnswering: null,
      calibrationError: null,
    });
  });
});
