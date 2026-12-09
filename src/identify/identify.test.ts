import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DECISION, PRIOR, type DecisionConfig } from '../config/identify';
import type { Species } from '../pack/schema';
import type { Calibration } from './calibrate';
import { decide, wholePercents, type Scored } from './decide';
import { identify, type EvidenceScore } from './identify';
import { placeAndSeason } from './prior';
import { testSpecies } from './test-species';
import { identification as identificationSchema, type Clue, type HelpHint } from './types';

const RAW: Calibration = { method: 'temperature', temperature: 1, evalSet: null };
const HINTS: HelpHint[] = [{ message: 'clue.songBand', values: { lowKhz: 1, highKhz: 2 } }];
const songClue: Clue = {
  message: 'clue.songBand',
  values: { lowKhz: 3, highKhz: 7 },
  evidence: { type: 'clipSpan', evidenceId: 'clip', startS: 0, endS: 3, lowHz: 3000, highHz: 7000 },
};

/** Species `in-0` … `in-9` live here; anything named `out-…` doesn't */
const PACK = new Map(
  Array.from({ length: 10 }, (_, i) => [`in-${String(i)}`, testSpecies(`in-${String(i)}`)]),
);
const lookup = (id: string): Species | null => PACK.get(id) ?? null;

const evidenceScore: fc.Arbitrary<EvidenceScore> = fc.record({
  taxonId: fc.oneof(
    fc.integer({ min: 0, max: 9 }).map((i) => `in-${String(i)}`),
    fc.integer({ min: 0, max: 9 }).map((i) => `out-${String(i)}`),
  ),
  score: fc.double({ min: 0, max: 1, noNaN: true }),
  clues: fc.array(fc.constant(songClue), { maxLength: 2 }),
});
const scores = fc.uniqueArray(evidenceScore, { selector: (s) => s.taxonId, maxLength: 12 });
const decision: fc.Arbitrary<DecisionConfig> = fc.record({
  somethingElseWeight: fc.double({ min: 0, max: 2, noNaN: true }),
  maxCandidates: fc.integer({ min: 1, max: 5 }),
  displayFloor: fc.double({ min: 0, max: 0.2, noNaN: true }),
  minTopProbability: fc.double({ min: 0, max: 1, noNaN: true }),
  maxSomethingElse: fc.double({ min: 0, max: 1, noNaN: true }),
});
const instant = fc
  .date({ min: new Date('2026-01-01'), max: new Date('2028-01-01'), noInvalidDate: true })
  .map((d) => d.toISOString());

function run(s: EvidenceScore[], observedAt: string, cfg: DecisionConfig) {
  return identify(
    { scores: s, observedAt, timeZone: 'Europe/Warsaw', calibration: RAW, whatWouldHelp: HINTS },
    lookup,
    { prior: PRIOR, decision: cfg },
  );
}

describe('identify: the honesty properties', () => {
  it('probabilities and "something else" sum to 1', () => {
    fc.assert(
      fc.property(scores, instant, decision, (s, at, cfg) => {
        const { identification } = run(s, at, cfg);
        if (identification.status === 'unknown') return true;
        const total = identification.candidates.reduce(
          (t, c) => t + c.probability,
          identification.somethingElse,
        );
        return Math.abs(total - 1) < 1e-9;
      }),
    );
  });

  it('never shows a ruled-out species, and says which were ruled out', () => {
    fc.assert(
      fc.property(scores, instant, decision, (s, at, cfg) => {
        const { identification, ruledOut } = run(s, at, cfg);
        const shown =
          identification.status === 'candidates'
            ? identification.candidates.map((c) => c.taxonId)
            : [];
        const outside = s.filter((e) => e.taxonId.startsWith('out-')).map((e) => e.taxonId);
        return (
          shown.every((id) => id.startsWith('in-')) &&
          ruledOut.map((r) => r.taxonId).join() === outside.join()
        );
      }),
    );
  });

  it('gives every candidate at least one clue with an evidence reference, and fits the schema', () => {
    fc.assert(
      fc.property(scores, instant, decision, (s, at, cfg) => {
        const { identification } = run(s, at, cfg);
        identificationSchema.parse(identification);
        return (
          identification.status === 'unknown' ||
          identification.candidates.every(
            (c) => c.clues.length > 0 && c.clues.every((clue) => 'type' in clue.evidence),
          )
        );
      }),
    );
  });

  it('answers "I don\'t know", with the hints, below the thresholds', () => {
    fc.assert(
      fc.property(scores, instant, decision, (s, at, cfg) => {
        const { identification } = run(s, at, cfg);
        if (identification.status === 'unknown')
          return identification.whatWouldHelp.length === HINTS.length;
        const top = identification.candidates[0]?.probability ?? 0;
        return top >= cfg.minTopProbability && identification.somethingElse <= cfg.maxSomethingElse;
      }),
    );
  });

  it('keeps candidates in order, within the limit and above the display floor', () => {
    fc.assert(
      fc.property(scores, instant, decision, (s, at, cfg) => {
        const { identification } = run(s, at, cfg);
        if (identification.status === 'unknown') return true;
        const p = identification.candidates.map((c) => c.probability);
        return (
          p.length <= cfg.maxCandidates &&
          p.every((x) => x >= cfg.displayFloor) &&
          p.every((x, i) => i === 0 || (p[i - 1] ?? 0) >= x)
        );
      }),
    );
  });

  it('says "I don\'t know" when every species is ruled out', () => {
    const { identification } = run(
      [{ taxonId: 'out-1', score: 0.99, clues: [songClue] }],
      '2026-12-09T08:00:00Z',
      DECISION,
    );
    expect(identification).toEqual({ status: 'unknown', whatWouldHelp: HINTS });
  });
});

describe("the user's own observations, as a likelihood", () => {
  const share = (id: string, s: EvidenceScore[]) => {
    const { identification } = run(s, '2026-12-09T08:00:00Z', {
      ...DECISION,
      minTopProbability: 0,
      maxSomethingElse: 1,
    });
    return identification.status === 'candidates'
      ? (identification.candidates.find((c) => c.taxonId === id)?.probability ?? 0)
      : 0;
  };

  it('changes nothing at 1', () => {
    fc.assert(
      fc.property(scores, instant, decision, (s, at, cfg) => {
        expect(
          run(
            s.map((e) => ({ ...e, likelihood: 1 })),
            at,
            cfg,
          ),
        ).toEqual(run(s, at, cfg));
      }),
    );
  });

  it("never raises a species' share when its observations fit it less", () => {
    fc.assert(
      fc.property(scores, fc.double({ min: 0.01, max: 1, noNaN: true }), (s, likelihood) => {
        const [first, ...rest] = s;
        if (!first) return;
        const before = share(first.taxonId, s);
        const after = share(first.taxonId, [{ ...first, likelihood }, ...rest]);
        expect(after).toBeLessThanOrEqual(before + 1e-9);
      }),
    );
  });

  it('turns a close call when an answer fits only one of two', () => {
    const two = (first: number, second: number): EvidenceScore[] => [
      { taxonId: 'in-1', score: 0.6, likelihood: first, clues: [songClue] },
      { taxonId: 'in-2', score: 0.5, likelihood: second, clues: [songClue] },
    ];
    expect(share('in-1', two(1, 1))).toBeGreaterThan(share('in-2', two(1, 1)));
    expect(share('in-2', two(0.1, 1))).toBeGreaterThan(share('in-1', two(0.1, 1)));
  });
});

describe('the place-and-season prior', () => {
  const winterOnly = testSpecies(
    'redwing',
    Array.from({ length: 48 }, (_, i) => (i < 12 || i >= 40 ? 0.8 : 0.01)),
  );

  it("rules out a species that doesn't live in the region", () => {
    expect(placeAndSeason(null, 1, PRIOR)).toEqual({ status: 'ruledOut', reason: 'region' });
  });

  it('weights a species in season by its presence and says so', () => {
    expect(placeAndSeason(winterOnly, 2, PRIOR)).toMatchObject({
      status: 'weighted',
      weight: 0.8,
      clue: { message: 'clue.seasonUsual', evidence: { type: 'prior', reason: 'season' } },
    });
  });

  it('down-weights a species out of season but keeps it possible, and says why', () => {
    expect(placeAndSeason(winterOnly, 24, PRIOR)).toMatchObject({
      status: 'weighted',
      weight: PRIOR.minSeasonWeight,
      clue: { message: 'clue.seasonRare', evidence: { type: 'prior', reason: 'season' } },
    });
  });

  it('lets the season move a close call: the same song in summer favours the summer bird', () => {
    const summerOnly = testSpecies(
      'in-summer',
      Array.from({ length: 48 }, (_, i) => (i >= 16 && i < 32 ? 0.8 : 0.01)),
    );
    const seasonal = new Map([
      ['redwing', winterOnly],
      ['in-summer', summerOnly],
    ]);
    const call = (observedAt: string) =>
      identify(
        {
          scores: [
            { taxonId: 'redwing', score: 0.6, clues: [songClue] },
            { taxonId: 'in-summer', score: 0.6, clues: [songClue] },
          ],
          observedAt,
          timeZone: 'Europe/Warsaw',
          calibration: RAW,
          whatWouldHelp: HINTS,
        },
        (id) => seasonal.get(id) ?? null,
        { prior: PRIOR, decision: DECISION },
      ).identification;
    expect(call('2027-01-10T08:00:00Z')).toMatchObject({ candidates: [{ taxonId: 'redwing' }] });
    expect(call('2027-06-10T08:00:00Z')).toMatchObject({ candidates: [{ taxonId: 'in-summer' }] });
  });
});

describe('decide', () => {
  const scored = (taxonId: string, weight: number): Scored => ({
    taxonId,
    weight,
    clues: [songClue],
  });

  it('follows the plan: weights over their sum plus "something else"', () => {
    const result = decide([scored('a', 0.6), scored('b', 0.3)], HINTS, {
      ...DECISION,
      somethingElseWeight: 0.1,
    });
    if (result.status !== 'candidates') throw new Error('Expected candidates');
    expect(result.candidates.map((c) => c.taxonId)).toEqual(['a', 'b']);
    expect(result.candidates[0]?.probability).toBeCloseTo(0.6);
    expect(result.candidates[1]?.probability).toBeCloseTo(0.3);
    expect(result.somethingElse).toBeCloseTo(0.1);
  });

  it('folds faint candidates into "something else"', () => {
    const result = decide([scored('a', 0.8), scored('b', 0.02)], HINTS, {
      ...DECISION,
      somethingElseWeight: 0.18,
    });
    expect(result.status === 'candidates' && result.candidates.map((c) => c.taxonId)).toEqual([
      'a',
    ]);
    expect(result.status === 'candidates' && result.somethingElse).toBeCloseTo(0.2);
  });

  it('says "I don\'t know" when the top candidate is weak', () => {
    expect(
      decide([scored('a', 0.3), scored('b', 0.3), scored('c', 0.3)], HINTS, DECISION).status,
    ).toBe('unknown');
  });
});

describe('wholePercents', () => {
  it('sums to 100, each within a point of the exact share', () => {
    fc.assert(
      fc.property(
        fc.array(fc.double({ min: 0.001, max: 1, noNaN: true }), { minLength: 1, maxLength: 5 }),
        (weights) => {
          const total = weights.reduce((a, b) => a + b, 0) * 1.25;
          const candidates = weights.map((w, i) => ({
            taxonId: String(i),
            probability: w / total,
            clues: [songClue],
          }));
          const somethingElse = 1 - candidates.reduce((t, c) => t + c.probability, 0);
          const shares = [...candidates.map((c) => c.probability), somethingElse];
          const percents = wholePercents({ status: 'candidates', candidates, somethingElse });
          return (
            percents.reduce((a, b) => a + b, 0) === 100 &&
            percents.every(
              (p, i) => Number.isInteger(p) && Math.abs(p - (shares[i] ?? 0) * 100) < 1,
            )
          );
        },
      ),
    );
  });

  it("rounds the plan's example to whole percents", () => {
    const candidates = [{ taxonId: 'parus-major', probability: 0.857, clues: [songClue] }];
    expect(wholePercents({ status: 'candidates', candidates, somethingElse: 0.143 })).toEqual([
      86, 14,
    ]);
  });
});
