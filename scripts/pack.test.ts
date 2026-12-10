import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SENSITIVE } from '../data/pack-sources/sensitive.ts';
import { PRIOR } from '../src/config/identify.ts';
import { REGION } from '../src/config/region.ts';
import { placeAndSeason } from '../src/identify/prior.ts';
import { pack as packSchema, type Pack } from '../src/pack/schema.ts';
import { packProblems } from '../src/pack/validate.ts';
import { ROOT, sha256 } from './lib/download.ts';

const PACK: Pack = packSchema.parse(
  JSON.parse(readFileSync(join(ROOT, 'data', 'pack', 'pack.json'), 'utf8')),
);

describe('the committed species pack', () => {
  it('has no problems', () => {
    expect(packProblems(PACK)).toEqual([]);
  });

  it('is the build’s output: its version is the hash of its content', () => {
    const { version, ...content } = PACK;
    expect(version).toBe(sha256(Buffer.from(JSON.stringify(content))).slice(0, 12));
  });

  it('records the sketches as they are on disk', () => {
    for (const sketch of PACK.sketches) {
      const file = readFileSync(join(ROOT, 'data', 'pack', 'sketches', `${sketch.id}.svg`));
      expect(sha256(file), sketch.id).toBe(sketch.sha256);
    }
  });

  it('covers the configured region', () => {
    expect(PACK.region).toEqual({ name: REGION.name, points: REGION.points });
  });

  it('has birds, mammals, trees, shrubs and wildflowers, each findable by a sense', () => {
    for (const group of ['bird', 'mammal', 'tree', 'wildflower'] as const) {
      expect(PACK.species.filter((s) => s.group === group).length).toBeGreaterThan(20);
    }
    expect(PACK.species.filter((s) => s.group === 'shrub').length).toBeGreaterThan(10);
  });

  it('weighs every week alike for wildflowers, and says so', () => {
    for (const s of PACK.species.filter((x) => x.group === 'wildflower')) {
      expect(s.presenceSource).toBe('no-season');
      expect(new Set(s.presence)).toEqual(new Set([1]));
    }
  });

  it('holds the spring migrants, each weighed by the week it is heard', () => {
    const oriole = PACK.species.find((s) => s.latin === 'Oriolus oriolus') ?? null;
    expect(oriole).not.toBeNull();
    const at = (week: number) => placeAndSeason(oriole, week, PRIOR);
    // BirdNET week 47 is early December, week 20 late May
    const december = at(47);
    const may = at(20);
    if (december.status !== 'weighted' || may.status !== 'weighted') throw new Error('ruled out');
    expect(december.clue.message).toBe('clue.seasonRare');
    expect(december.weight).toBe(PRIOR.minSeasonWeight);
    expect(may.clue.message).toBe('clue.seasonUsual');
    expect(may.weight).toBeGreaterThan(20 * december.weight);
    // A winter resident keeps its place in December
    const tit = placeAndSeason(
      PACK.species.find((s) => s.latin === 'Parus major') ?? null,
      47,
      PRIOR,
    );
    expect(tit.status === 'weighted' && tit.clue.message).toBe('clue.seasonUsual');
  });

  it('flags exactly the agreed sensitive species', () => {
    const flagged = PACK.species.filter((s) => s.sensitive).map((s) => s.latin);
    expect(flagged.toSorted()).toEqual([...SENSITIVE].toSorted());
  });
});

describe('the sensitive list', () => {
  // Agreed 2026-12-09, spring breeders 2026-12-10.
  // Removing a species from it is a safety decision, not a refactor.
  it('keeps every agreed species', () => {
    expect(SENSITIVE).toEqual(
      expect.arrayContaining([
        'Haliaeetus albicilla',
        'Astur gentilis',
        'Falco peregrinus',
        'Milvus milvus',
        'Circus cyaneus',
        'Strix aluco',
        'Asio otus',
        'Grus grus',
        'Dryocopus martius',
        'Alcedo atthis',
        'Cinclus cinclus',
        'Gavia arctica',
        // Spring breeders, agreed 2026-12-10: rare or persecuted nesters, ground nesters lost
        // to mowing or trampling, and colonies that photographers crowd
        'Ciconia nigra',
        'Clanga pomarina',
        'Pandion haliaetus',
        'Milvus migrans',
        'Pernis apivorus',
        'Circus pygargus',
        'Crex crex',
        'Botaurus stellaris',
        'Nycticorax nycticorax',
        'Limosa limosa',
        'Numenius arquata',
        'Sternula albifrons',
        'Merops apiaster',
        'Upupa epops',
        'Canis lupus',
        'Lynx lynx',
        'Lutra lutra',
        'Meles meles',
        'Castor fiber',
      ]),
    );
  });
});

describe('packProblems', () => {
  const tree = PACK.species.find((s) => s.group === 'tree');
  if (!tree?.winter) throw new Error('The pack has no trees');
  const withText = (en: string, uk: string): Pack => ({
    ...PACK,
    species: [{ ...tree, winter: { bark: { en, uk }, buds: tree.winter?.buds ?? { en, uk } } }],
  });

  it.each([
    ['The berries are edible.', 'Кора гладка.'],
    ['Poisonous to dogs.', 'Кора гладка.'],
    ['Smooth bark.', 'Ягоди їстівні.'],
    ['Smooth bark.', 'Плоди отруйні.'],
  ])('refuses edibility in "%s" / "%s"', (en, uk) => {
    expect(packProblems(withText(en, uk)).join()).toMatch(/edibility/);
  });

  it('accepts plain descriptions', () => {
    expect(packProblems(withText('Smooth and grey.', 'Гладка й сіра.'))).toEqual([]);
  });

  it('refuses a name without a known source', () => {
    const broken: Pack = {
      ...PACK,
      species: [
        { ...tree, nameRefs: { ...tree.nameRefs, uk: { source: 'google-translate', ref: '' } } },
      ],
    };
    expect(packProblems(broken)).toEqual([
      `${tree.id} (${tree.latin}): Ukrainian name has no source`,
    ]);
  });

  it('refuses a plant whose key is silent on what it is or on its leaves', () => {
    const key = { ...tree.key };
    delete key.form;
    delete key.leafShape;
    const silent: Pack = { ...PACK, species: [{ ...tree, key }] };
    expect(packProblems(silent)).toEqual([
      `${tree.id} (${tree.latin}): the plant key doesn't say what kind of plant`,
      `${tree.id} (${tree.latin}): the plant key doesn't say what its leaves are like`,
    ]);
  });
});
