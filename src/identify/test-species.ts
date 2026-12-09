import type { Species } from '../pack/schema';

/** A minimal pack species for identify tests, present at `presence` in every week unless given */
export function testSpecies(id: string, presence: number | number[] = 0.5): Species {
  const ref = { source: 'test', ref: id };
  return {
    id,
    latin: id,
    group: 'bird',
    findBy: ['listen'],
    names: { en: id, uk: id },
    nameRefs: { en: ref, uk: ref },
    presence: Array.isArray(presence) ? presence : new Array<number>(48).fill(presence),
    presenceSource: 'test',
    habitats: [],
    sensitive: false,
    sketch: 'songbird',
    winter: null,
    key: null,
  };
}
