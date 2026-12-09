import { describe, expect, test } from 'vitest';
import { SNAP } from '../config/snap';
import { evidence as evidenceSchema, identification } from '../identify/types';
import { PACK, speciesById } from '../pack/pack';
import { en } from '../i18n/messages/en';
import { KEY_QUESTIONS } from '../pack/schema';
import { answerId, answersTo, identifySnap, keyEvidence, keyFit, type SnapInput } from './key';

const TREES = PACK.species.filter((s) => s.group === 'tree');
const tree = (id: string) => {
  const species = speciesById(id);
  if (!species) throw new Error(`${id} is not in the pack`);
  return species;
};
const base: SnapInput = {
  answers: {},
  photoEvidenceId: 'photo',
  plantnet: null,
  observedAt: '2026-12-09T10:00:00.000Z',
  timeZone: 'Europe/Warsaw',
};
const run = (input: Partial<SnapInput>) =>
  identifySnap({ ...base, ...input }, TREES, speciesById, SNAP);
const leading = (input: Partial<SnapInput>) => {
  const { identification: result } = run(input);
  return result.status === 'candidates' ? result.candidates[0]?.taxonId : null;
};

describe('the winter tree key', () => {
  test('every tree in the pack has a place in it', () => {
    expect(TREES.length).toBeGreaterThan(20);
    for (const species of TREES) expect(species.key).not.toBeNull();
  });

  test('answers become observation evidence the notebook accepts', () => {
    const evidence = keyEvidence({ buds: 'opposite', bark: 'peeling' });
    expect(evidence).toEqual([
      { id: 'key-buds', type: 'observation', question: 'buds', answer: 'opposite' },
      { id: 'key-bark', type: 'observation', question: 'bark', answer: 'peeling' },
    ]);
    for (const e of evidence) expect(evidenceSchema.safeParse(e).success).toBe(true);
    expect(
      evidenceSchema.safeParse({
        id: 'x',
        type: 'observation',
        question: 'bark',
        answer: 'opposite',
      }).success,
    ).toBe(false);
  });

  test('a fitting answer is a clue; a misfit is a clue and costs the misread rate', () => {
    expect(keyFit(tree('fraxinus-excelsior'), { buds: 'opposite' }, SNAP)).toEqual({
      likelihood: 1,
      clues: [
        {
          message: 'clue.keyFits',
          values: { answer: 'budsOpposite' },
          evidence: { type: 'observation', evidenceId: 'key-buds' },
        },
      ],
    });
    const oak = keyFit(tree('quercus-robur'), { buds: 'opposite', bark: 'furrowed' }, SNAP);
    expect(oak.likelihood).toBeCloseTo(SNAP.misread);
    expect(oak.clues.map((c) => c.message)).toEqual(['clue.keyMisfits', 'clue.keyFits']);
  });

  test("a question a species doesn't list says nothing about it", () => {
    expect(keyFit(tree('pinus-sylvestris'), { buds: 'opposite' }, SNAP)).toEqual({
      likelihood: 1,
      clues: [],
    });
  });

  test('answer ids name the messages’ select options and buttons', () => {
    expect(answerId('budScales', 'one')).toBe('budScalesOne');
    for (const question of KEY_QUESTIONS)
      for (const answer of answersTo(question)) {
        const id = answerId(question, answer);
        expect(en).toHaveProperty(`key.a.${id}`);
        expect(en['clue.keyFits']).toContain(`${id} {`);
      }
  });
});

describe('identifySnap', () => {
  test('with no photo verdict and no answers, it says what would help', () => {
    expect(run({}).identification).toEqual({
      status: 'unknown',
      whatWouldHelp: [
        { message: 'hint.waitingForSignal', values: {} },
        { message: 'hint.answerKey', values: {} },
      ],
    });
  });

  test('the key alone ranks the trees that fit first, offline', () => {
    const { identification: result } = run({
      answers: { needles: 'no', buds: 'opposite', bark: 'peeling' },
    });
    expect(identification.safeParse(result).success).toBe(true);
    const fitting = TREES.filter(
      (s) =>
        s.key?.buds?.includes('opposite') &&
        s.key.bark?.includes('peeling') &&
        s.key.needles?.includes('no'),
    ).map((s) => s.id);
    expect(fitting.toSorted()).toEqual(['acer-pseudoplatanus', 'aesculus-hippocastanum']);
    // Two trees fit equally, so honesty says "not sure" rather than picking one
    expect(result.status).toBe('unknown');
  });

  test("the key's answers measurably change Pl@ntNet's ranking", () => {
    const plantnet = [
      { latin: 'Acer platanoides', score: 0.5 },
      { latin: 'Acer pseudoplatanus', score: 0.35 },
    ];
    expect(leading({ plantnet })).toBe('acer-platanoides');
    expect(leading({ plantnet, answers: { bark: 'peeling' } })).toBe('acer-pseudoplatanus');
  });

  test("Pl@ntNet's candidates carry the photo clue, then the key's", () => {
    const { identification: result } = run({
      plantnet: [{ latin: 'Fraxinus excelsior', score: 0.9 }],
      answers: { buds: 'opposite' },
    });
    if (result.status !== 'candidates') throw new Error('expected candidates');
    expect(result.candidates[0]?.clues.map((c) => c.message)).toEqual([
      'clue.seasonUsual',
      'clue.photoMatch',
      'clue.keyFits',
    ]);
  });

  test('a plant the pack lacks is ruled out, and said so', () => {
    const { ruledOut } = run({ plantnet: [{ latin: 'Ginkgo biloba', score: 0.9 }] });
    expect(ruledOut).toEqual([{ taxonId: 'ginkgo-biloba', reason: 'region' }]);
  });
});
