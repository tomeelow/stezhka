import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SENSITIVE } from '../data/pack-sources/sensitive.ts';
import { REGION } from '../src/config/region.ts';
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

  it('has birds, mammals and trees, each findable by a sense', () => {
    for (const group of ['bird', 'mammal', 'tree'] as const) {
      expect(PACK.species.filter((s) => s.group === group).length).toBeGreaterThan(20);
    }
  });

  it('flags exactly the agreed sensitive species', () => {
    const flagged = PACK.species.filter((s) => s.sensitive).map((s) => s.latin);
    expect(flagged.toSorted()).toEqual([...SENSITIVE].toSorted());
  });
});

describe('the sensitive list', () => {
  // Agreed 2026-12-09. Removing a species from it is a safety decision, not a refactor.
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
});
