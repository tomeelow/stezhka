import { describe, expect, test } from 'vitest';
import { TRACKS } from '../config/tracks';
import { en } from '../i18n/messages/en';
import { evidence as evidenceSchema } from '../identify/types';
import { PACK, speciesById } from '../pack/pack';
import { TRACK_KEY, TRACK_QUESTIONS, type Species } from '../pack/schema';
import type { Print, Span } from './schema';
import {
  NOTHING_MEASURED,
  identifyTracks,
  printFit,
  rankPrints,
  spanFit,
  trackAnswerId,
  trackEvidence,
  uncovered,
  type Measurements,
  type TrackAnswers,
  type TracksInput,
  whatWouldHelp,
} from './score';
import { TRACK_TABLE } from './table';

const WINTER = { observedAt: '2026-12-10T10:00:00.000Z', timeZone: 'Europe/Warsaw' };
const input = (measured: Partial<Measurements>, answers: TrackAnswers = {}): TracksInput => ({
  measured: { ...NOTHING_MEASURED, ...measured },
  answers,
  trail: false,
  ...WINTER,
});
/** The table's species only: what the key itself can tell apart */
const COVERED: Species[] = PACK.species.filter((s) =>
  TRACK_TABLE.prints.some((p) => p.taxonId === s.id),
);
const run = (i: TracksInput, species: readonly Species[] = PACK.species) =>
  identifyTracks(i, TRACK_TABLE, species, speciesById, TRACKS).identification;

/** The middle of a cited span, or its one bound */
const middle = ([min, max]: Span) =>
  min !== null && max !== null ? (min + max) / 2 : (min ?? max ?? 0);

/** A print as its row describes it, with what anyone would see in it */
function reference(print: Print): TracksInput {
  return input(
    {
      length: print.lengthMm ? middle(print.lengthMm) : null,
      width: print.widthMm ? middle(print.widthMm) : null,
      stride: print.strideMm ? middle(print.strideMm) : null,
      straddle: print.straddleMm ? middle(print.straddleMm) : null,
      toes: print.toes?.usual[0] ?? null,
    },
    {
      ...(print.claws && print.claws !== 'may'
        ? { claws: print.claws === 'show' ? 'yes' : 'no' }
        : {}),
      ...(print.xTest ? { xTest: print.xTest === 'fits' ? 'yes' : 'no' } : {}),
      ...(print.gait?.[0] ? { gait: print.gait[0] } : {}),
      ...(print.line?.[0] ? { line: print.line[0] } : {}),
    },
  );
}

describe('the cited table', () => {
  test('every row is a pack species that Tracks can find', () => {
    for (const print of TRACK_TABLE.prints) {
      expect(speciesById(print.taxonId)?.findBy, print.taxonId).toContain('tracks');
    }
  });

  test('every source shows on the credits page with its licence', () => {
    for (const source of TRACK_TABLE.sources) {
      expect(source.licence.length).toBeGreaterThan(0);
      expect(source.attribution.length).toBeGreaterThan(0);
    }
  });

  test('the species it has no row for are known, not forgotten', () => {
    const missing = uncovered(TRACK_TABLE, PACK.species).map((s) => s.id);
    expect(missing).toContain('anas-platyrhynchos');
    expect(missing).not.toContain('canis-familiaris');
    expect(missing.length + TRACK_TABLE.prints.length).toBe(
      PACK.species.filter((s) => s.findBy.includes('tracks')).length,
    );
  });
});

describe('soft likelihood per feature', () => {
  test('inside a span is 1, at its edge falls towards the edge value, beyond it is unlikely', () => {
    expect(spanFit(50, [40, 60], TRACKS)).toEqual({ fit: 'inside', likelihood: 1 });
    const edge = spanFit(66, [40, 60], TRACKS);
    expect(edge.fit).toBe('edge');
    expect(edge.likelihood).toBeLessThan(1);
    expect(edge.likelihood).toBeGreaterThanOrEqual(TRACKS.edgeLikelihood);
    expect(spanFit(80, [40, 60], TRACKS)).toEqual({
      fit: 'outside',
      likelihood: TRACKS.outsideLikelihood,
    });
    expect(spanFit(20, [null, 65], TRACKS).fit).toBe('inside');
    // A source's single figure counts as about that much
    expect(spanFit(52, [50, 50], TRACKS).fit).toBe('inside');
    expect(spanFit(57, [50, 50], TRACKS).fit).toBe('edge');
  });

  test('a feature a row leaves out is an even chance, with no clue', () => {
    const wolf = TRACK_TABLE.prints.find((p) => p.taxonId === 'canis-lupus');
    expect(wolf?.toes).toBeUndefined();
    expect(wolf && printFit(wolf, false, { ...NOTHING_MEASURED, toes: 3 }, {}, TRACKS)).toEqual({
      likelihood: TRACKS.unstated,
      clues: [],
    });
  });

  test('every clue points at the measurement or answer it came from', () => {
    const fox = TRACK_TABLE.prints.find((p) => p.taxonId === 'vulpes-vulpes');
    const fit =
      fox &&
      printFit(fox, false, { ...NOTHING_MEASURED, length: 52, toes: 4 }, { claws: 'yes' }, TRACKS);
    expect(fit?.clues.map((c) => c.evidence)).toEqual([
      { type: 'measurement', evidenceId: 'length' },
      { type: 'measurement', evidenceId: 'toes' },
      { type: 'observation', evidenceId: 'key-claws' },
    ]);
    expect(fit?.clues[0]?.values).toEqual({ measure: 'length', cm: 5.2, fit: 'inside' });
  });
});

describe('identifying a print', () => {
  // The key alone: the prior rightly ranks a rare lynx below a common fox, whatever the print
  test.each(TRACK_TABLE.prints.map((p) => [p.taxonId, p] as const))(
    "%s's reference print ranks in its top 3 on the key's own fit",
    (taxonId, print) => {
      const ranked = rankPrints(reference(print), TRACK_TABLE, speciesById, TRACKS);
      const own = ranked.find((r) => r.taxonId === taxonId)?.likelihood ?? 0;
      expect(own).toBeGreaterThan(0.5);
      expect(ranked.filter((r) => r.likelihood > own).length).toBeLessThan(3);
    },
  );

  test('look-alikes in the table come back split, not overconfident', () => {
    // A 7.5 × 6 cm print, toes not counted: by size alone a boar, a red deer or an otter
    const hoof = input({ length: 75, width: 60 });
    const ranked = rankPrints(hoof, TRACK_TABLE, speciesById, TRACKS);
    expect(ranked.slice(0, 3).map((r) => r.taxonId)).toEqual(
      expect.arrayContaining(['cervus-elaphus', 'sus-scrofa', 'lutra-lutra']),
    );
    const result = run(hoof, COVERED);
    if (result.status === 'candidates') expect(result.candidates[0]?.probability).toBeLessThan(0.8);
    // Counting the marks splits them: four for a boar's hooves and dewclaws, two for a deer
    const four = run(input({ length: 75, width: 60, toes: 4 }), COVERED);
    expect(four.status === 'candidates' ? four.candidates[0]?.taxonId : null).toBe('sus-scrofa');
  });

  test('fox and dog come back split, and the X-test tells them apart', () => {
    const fox = { length: 50, width: 38, toes: 4 };
    const likelihood = (r: ReturnType<typeof rankPrints>, id: string) =>
      r.find((p) => p.taxonId === id)?.likelihood ?? 0;
    const unsure = rankPrints(input(fox, { claws: 'yes' }), TRACK_TABLE, speciesById, TRACKS);
    expect(likelihood(unsure, 'canis-familiaris')).toBeGreaterThan(0.2);
    const fits = rankPrints(
      input(fox, { claws: 'yes', xTest: 'yes' }),
      TRACK_TABLE,
      speciesById,
      TRACKS,
    );
    expect(likelihood(fits, 'vulpes-vulpes')).toBeGreaterThan(likelihood(fits, 'canis-familiaris'));
    const crosses = rankPrints(
      input(fox, { claws: 'yes', xTest: 'no' }),
      TRACK_TABLE,
      speciesById,
      TRACKS,
    );
    expect(likelihood(crosses, 'canis-familiaris')).toBeGreaterThan(
      likelihood(crosses, 'vulpes-vulpes'),
    );
  });

  test('pine and stone marten come back split: no cited feature in a photo tells them apart', () => {
    const marten = input({ length: 42, toes: 5 }, { gait: 'bounds' });
    const ranked = rankPrints(marten, TRACK_TABLE, speciesById, TRACKS);
    const of = (id: string) => ranked.find((r) => r.taxonId === id)?.likelihood;
    expect(of('martes-martes')).toBe(of('martes-foina'));
    const result = run(marten, COVERED);
    if (result.status === 'candidates') expect(result.candidates[0]?.probability).toBeLessThan(0.8);
  });

  test("a trail's width moves a fox-or-wolf print towards the one whose trail it fits", () => {
    // 10 cm long: past the fox's range and inside the wolf's, so the trail has work to do
    const foxOverWolf = (straddle: number | null) => {
      const ranked = rankPrints(input({ length: 100, straddle }), TRACK_TABLE, speciesById, TRACKS);
      const of = (id: string) => ranked.find((r) => r.taxonId === id)?.likelihood ?? 0;
      return of('vulpes-vulpes') / of('canis-lupus');
    };
    expect(foxOverWolf(80)).toBeGreaterThan(foxOverWolf(null));
    expect(foxOverWolf(200)).toBeLessThan(foxOverWolf(null));
  });

  test("a bird's foot decides whose share the species without a row keep", () => {
    // Only birds lack rows now, so saying it is no bird's foot shrinks "something else"
    const fox = { length: 50, width: 38, toes: 4 };
    const answers = { claws: 'yes', xTest: 'yes' } as const;
    const share = (r: ReturnType<typeof run>) => (r.status === 'candidates' ? r.somethingElse : 1);
    const paw = run(input(fox, { ...answers, birdFoot: 'no' }));
    expect(paw.status).toBe('candidates');
    expect(share(paw)).toBeLessThan(share(run(input(fox, answers))));
    // A bird's foot ranks the birds with a row by length: 7 cm the pheasant, 5 cm the pigeon
    const pheasant = input({ length: 70 }, { birdFoot: 'yes' });
    expect(rankPrints(pheasant, TRACK_TABLE, speciesById, TRACKS)[0]?.taxonId).toBe(
      'phasianus-colchicus',
    );
    const pigeon = input({ length: 52 }, { birdFoot: 'yes' });
    expect(rankPrints(pigeon, TRACK_TABLE, speciesById, TRACKS)[0]?.taxonId).toBe('columba-livia');
  });

  test('"what would help" asks whether it is a bird\'s foot until that is answered', () => {
    const hoof = input({ length: 75, width: 60 });
    const hints = whatWouldHelp(
      hoof,
      TRACK_TABLE,
      rankPrints(hoof, TRACK_TABLE, speciesById, TRACKS),
    );
    expect(hints[0]?.values.feature).toBe('birdFoot');
  });

  test('species the table cannot weigh keep the answer modest', () => {
    const fox = input({ length: 50, width: 38, toes: 4 }, { claws: 'yes', xTest: 'yes' });
    const share = (r: ReturnType<typeof run>) =>
      r.status === 'candidates' ? (r.candidates[0]?.probability ?? 0) : 0;
    expect(share(run(fox))).toBeLessThan(share(run(fox, COVERED)));
  });

  test('measurements outside every range give "I don\'t know"', () => {
    expect(run(input({ length: 400, width: 300, toes: 3 })).status).toBe('unknown');
    expect(run(input({ length: 400, width: 300, toes: 3 }), COVERED).status).toBe('unknown');
  });

  test('nothing measured or answered gives "I don\'t know" and asks for a scale first', () => {
    const nothing = run(input({}));
    expect(nothing.status).toBe('unknown');
    if (nothing.status === 'unknown')
      expect(nothing.whatWouldHelp[0]).toEqual({
        message: 'hint.track',
        values: { feature: 'scale' },
      });
  });

  test('no scale gives no length clue', () => {
    const toesOnly = run(input({ toes: 2 }), COVERED);
    const clues =
      toesOnly.status === 'candidates' ? toesOnly.candidates.flatMap((c) => c.clues) : [];
    expect(clues.some((c) => c.message === 'clue.trackSize')).toBe(false);
    expect(trackEvidence({ ...NOTHING_MEASURED, toes: 2 }, {}).map((e) => e.id)).toEqual(['toes']);
  });

  test('"what would help" asks for what tells the leading species apart', () => {
    // Boar and red deer lead on size alone; the count of marks tells them apart
    const hoof = input({ length: 75, width: 60 }, { birdFoot: 'no' });
    const hints = whatWouldHelp(
      hoof,
      TRACK_TABLE,
      rankPrints(hoof, TRACK_TABLE, speciesById, TRACKS),
    );
    expect(hints.map((h) => h.values.feature)).toEqual(['toes', 'trail']);
  });
});

describe('evidence', () => {
  test('measurements and answers become evidence the notebook accepts', () => {
    const evidence = trackEvidence(
      { length: 52.4, width: 38, stride: null, straddle: null, toes: 4 },
      { claws: 'yes', gait: 'trot' },
    );
    expect(evidence.map((e) => e.id)).toEqual(['length', 'width', 'toes', 'key-claws', 'key-gait']);
    expect(evidence[0]).toMatchObject({
      type: 'measurement',
      value: 52,
      unit: 'mm',
      confirmedByUser: true,
    });
    for (const e of evidence) expect(evidenceSchema.safeParse(e).success).toBe(true);
    expect(
      evidenceSchema.safeParse({ id: 'x', type: 'observation', question: 'gait', answer: 'yes' })
        .success,
    ).toBe(false);
  });

  test('answer ids name the messages’ buttons', () => {
    for (const question of TRACK_QUESTIONS)
      for (const answer of TRACK_KEY[question]) {
        const id = trackAnswerId(question, answer);
        expect(en).toHaveProperty(`tracks.a.${id}`);
        expect(en['clue.trackFits']).toContain(`${id} {`);
      }
  });
});
