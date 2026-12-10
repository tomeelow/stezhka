import { z } from 'zod';

/**
 * The species pack: the one source for names, weekly presence, habitats, sensitivity and
 * illustration credits. `scripts/build-pack.ts` writes it and the app loads it, both
 * through this schema.
 */

export const HABITATS = [
  'forest',
  'park',
  'town',
  'water',
  'wetland',
  'farmland',
  'meadow',
] as const;
export type Habitat = (typeof HABITATS)[number];

/** Stezhka's own group sketches, until species plates arrive with the species pages. */
export const SKETCHES = [
  'songbird',
  'corvid',
  'woodpecker',
  'waterfowl',
  'wader',
  'raptor',
  'owl',
  'pigeon',
  'gamebird',
  'gull',
  'canid',
  'felid',
  'deer',
  'boar',
  'hare',
  'squirrel',
  'mustelid',
  'beaver',
  'hedgehog',
  'rodent',
  'broadleaf',
  'conifer',
] as const;
export type Sketch = (typeof SKETCHES)[number];

/**
 * The winter tree key: what anyone can see on a tree in winter, as questions with fixed
 * answers. A species lists the answers that fit it; a question it doesn't list tells
 * nothing about it (a pine has no buds to count scales on).
 */
export const TREE_KEY = {
  needles: ['yes', 'no'],
  buds: ['opposite', 'alternate'],
  budScales: ['one', 'several'],
  bark: ['smooth', 'furrowed', 'peeling'],
} as const;
export type KeyQuestion = keyof typeof TREE_KEY;
export type KeyAnswer<Q extends KeyQuestion = KeyQuestion> = (typeof TREE_KEY)[Q][number];
export const KEY_QUESTIONS = Object.keys(TREE_KEY) as KeyQuestion[];

/**
 * What the user can see in a print or a trail, with fixed answers: a bird's foot, claw
 * marks, whether an X fits between the pads, the trail's pattern and line. Counts and
 * lengths are measured.
 */
export const TRACK_KEY = {
  birdFoot: ['yes', 'no'],
  claws: ['yes', 'no'],
  xTest: ['yes', 'no'],
  gait: ['walk', 'trot', 'bounds'],
  line: ['straight', 'meandering'],
} as const;
export type TrackQuestion = keyof typeof TRACK_KEY;
export type TrackAnswer<Q extends TrackQuestion = TrackQuestion> = (typeof TRACK_KEY)[Q][number];
export const TRACK_QUESTIONS = Object.keys(TRACK_KEY) as TrackQuestion[];

/** Every question a find's observations can answer, from either key */
export const ALL_KEYS: Record<KeyQuestion | TrackQuestion, readonly string[]> = {
  ...TREE_KEY,
  ...TRACK_KEY,
};

export const treeKey = z.object({
  needles: z.array(z.enum(TREE_KEY.needles)).min(1).optional(),
  buds: z.array(z.enum(TREE_KEY.buds)).min(1).optional(),
  budScales: z.array(z.enum(TREE_KEY.budScales)).min(1).optional(),
  bark: z.array(z.enum(TREE_KEY.bark)).min(1).optional(),
});
export type TreeKey = z.infer<typeof treeKey>;

/** The pack's id for a Latin name, as identifiers give it: kebab case, e.g. `parus-major` */
export function taxonIdOf(latin: string): string {
  return latin.trim().toLowerCase().replace(/\s+/g, '-');
}

export const WEEKS = 48; // BirdNET's year: four "weeks" a month

const text = z.string().trim().min(1);
const localised = z.object({ en: text, uk: text });

/** Where a piece of data came from, under what licence. Credits are generated from these. */
export const source = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  title: text,
  url: z.url(),
  licence: text,
  attribution: text,
});
export type Source = z.infer<typeof source>;

const nameRef = z.object({ source: z.string(), ref: z.string() });

export const species = z
  .object({
    /** The Latin name in kebab case, e.g. `parus-major`: the taxonId finds refer to */
    id: z.string().regex(/^[a-z]+(-[a-z]+)+$/),
    latin: text,
    group: z.enum(['bird', 'mammal', 'tree']),
    /** The senses that can find it */
    findBy: z.array(z.enum(['listen', 'snap', 'tracks'])).min(1),
    names: localised,
    /** Where each name was taken from: no machine translation */
    nameRefs: z.object({ en: nameRef, uk: nameRef }),
    /** How likely it is around here in each of the 48 weeks, 0–1 */
    presence: z.array(z.number().min(0).max(1)).length(WEEKS),
    presenceSource: z.string(),
    habitats: z.array(z.enum(HABITATS)).min(1),
    /** Locations are coarsened on every share (nests, dens, rare breeders) */
    sensitive: z.boolean(),
    sketch: z.enum(SKETCHES),
    /** Winter features of a tree, for its species page (never a clue) */
    winter: z.object({ bark: localised, buds: localised }).nullable(),
    /** What fits it in the winter tree key: answers to questions, so a real clue */
    key: treeKey.nullable(),
  })
  .refine((s) => (s.group === 'tree') === (s.winter !== null), {
    error: 'Trees, and only trees, describe their bark and buds',
  })
  .refine((s) => (s.group === 'tree') === (s.key !== null), {
    error: 'Trees, and only trees, have a place in the winter key',
  });
export type Species = z.infer<typeof species>;

export const pack = z.object({
  /** A hash of everything below: finds record which pack produced them */
  version: z.string().regex(/^[0-9a-f]{12}$/),
  region: z.object({
    name: localised,
    points: z.array(z.object({ lat: z.number(), lon: z.number() })).min(1),
  }),
  sources: z.array(source).min(1),
  /** Each drawing's hash, so changing a sketch changes the pack version */
  sketches: z.array(
    z.object({
      id: z.enum(SKETCHES),
      source: z.string(),
      sha256: z.string().regex(/^[0-9a-f]{64}$/),
    }),
  ),
  species: z.array(species).min(1),
});
export type Pack = z.infer<typeof pack>;
