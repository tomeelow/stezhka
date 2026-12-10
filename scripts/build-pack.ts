/**
 * Builds the species pack for Warsaw and central Poland into data/pack/pack.json.
 *
 * - Birds: every bird the BirdNET+ geomodel scores at or above the winter threshold, or over
 *   a run of spring weeks at or above the spring threshold, at the best of the region's
 *   points; names from BirdNET's taxonomy. Presence is kept for all 48 weeks, so a migrant
 *   in the pack is still down-weighted out of season.
 * - Mammals (for Tracks): the hand list in data/pack-sources/mammals.ts; presence from
 *   the geomodel; names from the taxonomy or, where it has none, picked from Wikidata.
 * - Trees: the hand list in data/pack-sources/trees.ts, present all year; names picked
 *   from Wikidata.
 *
 * The pack is checked with the app's own schema and `packProblems`; any gap fails the build.
 * Needs `pnpm fetch-models` first (it reads the geomodel from .cache/models).
 *
 * Usage: pnpm build-pack
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as ort from 'onnxruntime-web';
import { z } from 'zod';
import { BIRDS, EXCLUDED_BIRDS } from '../data/pack-sources/birds.ts';
import { MAMMALS } from '../data/pack-sources/mammals.ts';
import { PLANTS } from '../data/pack-sources/plants.ts';
import { SENSITIVE } from '../data/pack-sources/sensitive.ts';
import { TREE_KEYS, TREES } from '../data/pack-sources/trees.ts';
import {
  REGION,
  SPRING_BIRD_THRESHOLD,
  SPRING_RUN_WEEKS,
  SPRING_WEEKS,
  WINTER_BIRD_THRESHOLD,
  WINTER_WEEKS,
} from '../src/config/region.ts';
import {
  pack as packSchema,
  SKETCHES,
  WEEKS,
  type Pack,
  type Source,
  type Species,
} from '../src/pack/schema.ts';
import { bestRun, seasonMean } from '../src/pack/season.ts';
import { packProblems, taxonId } from '../src/pack/validate.ts';
import { parseCsv } from './lib/csv.ts';
import { download, ROOT, sha256 } from './lib/download.ts';
import { LIVE_APP, UPSTREAM } from './lib/upstream.ts';

const MODELS = join(ROOT, '.cache', 'models');
const PACK_DIR = join(ROOT, 'data', 'pack');
const sketchPath = (id: string) => join(PACK_DIR, 'sketches', `${id}.svg`);

const SOURCES = {
  taxonomy: {
    id: 'birdnet-taxonomy',
    title: 'BirdNET taxonomy (BirdNET Live)',
    url: `https://github.com/${LIVE_APP.replace(/\/([0-9a-f]{40})$/, '/blob/$1')}/assets/models/taxonomy.csv`,
    licence: 'MIT',
    attribution: 'BirdNET Live by the K. Lisa Yang Center for Conservation Bioacoustics',
  },
  geomodel: {
    id: 'birdnet-geomodel',
    title: 'BirdNET+ Geomodel V4.0',
    url: 'https://github.com/birdnet-team/geomodel/releases/tag/v4.0',
    licence: 'Apache-2.0, with the BirdNET acceptable use policy',
    attribution:
      'BirdNET+ by the K. Lisa Yang Center for Conservation Bioacoustics and Chemnitz University of Technology',
  },
  wikidata: {
    id: 'wikidata',
    title: 'Wikidata',
    url: 'https://www.wikidata.org/',
    licence: 'CC0-1.0',
    attribution: 'Wikidata contributors',
  },
  perennial: {
    id: 'perennial',
    title: 'Trees and shrubs stand all year',
    url: 'https://github.com/tomeelow/stezhka',
    licence: 'CC0-1.0',
    attribution: 'Stezhka',
  },
  noSeason: {
    id: 'no-season',
    title: 'No season known yet: every week weighed alike',
    url: 'https://github.com/tomeelow/stezhka',
    licence: 'CC0-1.0',
    attribution: 'Stezhka',
  },
  sketches: {
    id: 'stezhka-sketches',
    title: 'Group sketches',
    url: 'https://github.com/tomeelow/stezhka/tree/main/data/pack/sketches',
    licence: 'CC0-1.0',
    attribution: 'Drawn for Stezhka',
  },
} as const satisfies Record<string, Source>;

// --- Inputs ------------------------------------------------------------------------------

const taxonomy = new Map(
  parseCsv((await download(UPSTREAM.taxonomy, MODELS)).toString('utf8')).map((row) => [
    row.scientific_name ?? '',
    row,
  ]),
);

const wikidata = z
  .record(
    z.string(),
    z.object({ qid: z.string(), en: z.array(z.string()), uk: z.array(z.string()) }),
  )
  .parse(
    JSON.parse(readFileSync(join(ROOT, 'data', 'pack-sources', 'wikidata-names.json'), 'utf8')),
  );

const geoLabels = (await download(UPSTREAM.geoLabels, MODELS))
  .toString('utf8')
  .trim()
  .split('\n')
  .map((row) => row.split('\t')[1] ?? '');

// --- Presence from the geomodel ------------------------------------------------------------

/** For each geomodel species, the best score over the region's points, per week. */
async function regionalPresence(): Promise<Map<string, number[]>> {
  ort.env.wasm.numThreads = 1;
  const session = await ort.InferenceSession.create(await download(UPSTREAM.geoModel, MODELS), {
    executionProviders: ['wasm'],
    extra: { session: { disable_quant_qdq: '1' } },
  });
  const best = geoLabels.map(() => new Array<number>(WEEKS).fill(0));
  for (const { lat, lon } of REGION.points) {
    for (let week = 1; week <= WEEKS; week++) {
      const input = new ort.Tensor('float32', Float32Array.from([lat, lon, week]), [1, 3]);
      const output = (await session.run({ input })).probabilities;
      if (!(output?.data instanceof Float32Array)) throw new Error('Unexpected geomodel output');
      output.data.forEach((score, i) => {
        const row = best[i];
        if (row && score > (row[week - 1] ?? 0)) row[week - 1] = score;
      });
    }
  }
  return new Map(geoLabels.map((latin, i) => [latin, (best[i] ?? []).map(round3)]));
}

const round3 = (value: number) => Math.round(value * 1000) / 1000;
const winterMean = (presence: number[]) => seasonMean(presence, WINTER_WEEKS);
const springRun = (presence: number[]) => bestRun(presence, SPRING_WEEKS, SPRING_RUN_WEEKS);

// --- Names ---------------------------------------------------------------------------------

/** Ukrainian species names are written in sentence case: «Синиця велика». */
const sentenceCase = (name: string) =>
  name.charAt(0).toLocaleUpperCase('uk') + name.slice(1).toLocaleLowerCase('uk');

const errors: string[] = [];

function fromTaxonomy(latin: string): Pick<Species, 'names' | 'nameRefs'> | null {
  const row = taxonomy.get(latin);
  const en = row?.common_name_en ?? '';
  const uk = row?.common_name_uk ?? '';
  if (!row || en === '' || uk === '') return null;
  const ref = { source: SOURCES.taxonomy.id, ref: row.birdnet_id ?? latin };
  return { names: { en, uk: sentenceCase(uk) }, nameRefs: { en: ref, uk: ref } };
}

/** A hand-picked name must be one Wikidata records for the species (case aside). */
function fromWikidata(latin: string, picked: { en: string; uk: string }) {
  const entry = wikidata[latin];
  if (!entry) {
    errors.push(`${latin}: not in wikidata-names.json (run scripts/fetch-names.ts)`);
    return null;
  }
  const has = (list: string[], name: string) =>
    list.some((candidate) => candidate.toLocaleLowerCase() === name.toLocaleLowerCase());
  if (!has(entry.en, picked.en)) errors.push(`${latin}: "${picked.en}" is not a Wikidata name`);
  if (!has(entry.uk, picked.uk)) errors.push(`${latin}: "${picked.uk}" is not a Wikidata name`);
  const ref = { source: SOURCES.wikidata.id, ref: entry.qid };
  return { names: { en: picked.en, uk: sentenceCase(picked.uk) }, nameRefs: { en: ref, uk: ref } };
}

// --- Species -------------------------------------------------------------------------------

const presence = await regionalPresence();
const sensitive = new Set<string>(SENSITIVE);
const species: Species[] = [];

const birds = [...presence]
  .filter(([latin, weeks]) => {
    const row = taxonomy.get(latin);
    return (
      row?.taxon_group === 'Aves' &&
      !EXCLUDED_BIRDS.includes(latin) &&
      (winterMean(weeks) >= WINTER_BIRD_THRESHOLD || springRun(weeks) >= SPRING_BIRD_THRESHOLD)
    );
  })
  .map(([latin]) => latin);

for (const latin of birds) {
  const curation = BIRDS[latin];
  const named = fromTaxonomy(latin);
  if (!curation) errors.push(`${latin}: selected by the geomodel but not in birds.ts`);
  if (!named) errors.push(`${latin}: no English or Ukrainian name in the taxonomy`);
  if (!curation || !named) continue;
  species.push({
    id: taxonId(latin),
    latin,
    group: 'bird',
    findBy: curation.tracks ? ['listen', 'tracks'] : ['listen'],
    ...named,
    presence: presence.get(latin) ?? [],
    presenceSource: SOURCES.geomodel.id,
    habitats: curation.habitats,
    sensitive: sensitive.has(latin),
    sketch: curation.sketch,
    winter: null,
    key: null,
  });
}
for (const latin of Object.keys(BIRDS)) {
  if (!birds.includes(latin))
    errors.push(`${latin}: in birds.ts but below the winter and spring thresholds`);
}

for (const [latin, curation] of Object.entries(MAMMALS)) {
  const named = curation.names ? fromWikidata(latin, curation.names) : fromTaxonomy(latin);
  const weeks = presence.get(latin);
  if (!named) errors.push(`${latin}: no names (add them in mammals.ts from Wikidata)`);
  if (!weeks) errors.push(`${latin}: not in the geomodel, so no presence`);
  if (!named || !weeks) continue;
  species.push({
    id: taxonId(latin),
    latin,
    group: 'mammal',
    findBy: ['tracks'],
    ...named,
    presence: weeks,
    presenceSource: SOURCES.geomodel.id,
    habitats: curation.habitats,
    sensitive: sensitive.has(latin),
    sketch: curation.sketch,
    winter: null,
    key: null,
  });
}

for (const [latin, curation] of Object.entries(TREES)) {
  const named = fromWikidata(latin, curation.names);
  if (!named) continue;
  species.push({
    id: taxonId(latin),
    latin,
    group: 'tree',
    findBy: ['snap'],
    ...named,
    presence: new Array<number>(WEEKS).fill(1),
    presenceSource: SOURCES.perennial.id,
    habitats: curation.habitats,
    sensitive: sensitive.has(latin),
    sketch: curation.sketch,
    winter: { bark: curation.bark, buds: curation.buds },
    key: TREE_KEYS[latin] ?? null,
  });
  if (!TREE_KEYS[latin]) errors.push(`${latin}: no place in the winter key (TREE_KEYS)`);
}
for (const latin of Object.keys(TREE_KEYS)) {
  if (!(latin in TREES)) errors.push(`${latin}: in TREE_KEYS but not in TREES`);
}

for (const [latin, curation] of Object.entries(PLANTS)) {
  const named = fromWikidata(latin, curation.names);
  if (!named) continue;
  if (latin in TREES) errors.push(`${latin}: in both trees.ts and plants.ts`);
  const shrub = curation.group === 'shrub';
  species.push({
    id: taxonId(latin),
    latin,
    group: curation.group,
    findBy: ['snap'],
    ...named,
    presence: new Array<number>(WEEKS).fill(1),
    presenceSource: shrub ? SOURCES.perennial.id : SOURCES.noSeason.id,
    habitats: curation.habitats,
    sensitive: sensitive.has(latin),
    sketch: curation.sketch,
    winter: null,
    key: curation.key,
  });
}

for (const latin of sensitive) {
  if (!species.some((s) => s.latin === latin))
    errors.push(`${latin}: sensitive but not in the pack`);
}
for (const sketch of SKETCHES) {
  if (!existsSync(sketchPath(sketch))) {
    errors.push(`sketch ${sketch}: no data/pack/sketches/${sketch}.svg`);
  }
}

// --- Pack ----------------------------------------------------------------------------------

const groupOrder = { bird: 0, mammal: 1, tree: 2, shrub: 3, wildflower: 4 } as const;
species.sort((a, b) => groupOrder[a.group] - groupOrder[b.group] || a.latin.localeCompare(b.latin));

const content: Omit<Pack, 'version'> = {
  region: { name: REGION.name, points: [...REGION.points] },
  sources: Object.values(SOURCES),
  sketches: SKETCHES.filter((id) => existsSync(sketchPath(id))).map((id) => ({
    id,
    source: SOURCES.sketches.id,
    sha256: sha256(readFileSync(sketchPath(id))),
  })),
  species,
};
const pack: Pack = {
  version: sha256(Buffer.from(JSON.stringify(content))).slice(0, 12),
  ...content,
};

const parsed = packSchema.safeParse(pack);
if (!parsed.success)
  errors.push(...parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`));
else errors.push(...packProblems(parsed.data));

// --- Report --------------------------------------------------------------------------------

const count = (group: Species['group']) => species.filter((s) => s.group === group).length;
const gaps = {
  'missing Ukrainian names': species.filter((s) => s.names.uk.trim() === '').length,
  'missing licences': species.filter((s) => !(SKETCHES as readonly string[]).includes(s.sketch))
    .length,
  'species without presence': species.filter((s) => s.presence.every((p) => p === 0)).length,
};
console.log(
  `Pack ${pack.version}: ${String(count('bird'))} birds, ${String(count('mammal'))} mammals, ` +
    `${String(count('tree'))} trees, ${String(count('shrub'))} shrubs, ${String(count('wildflower'))} wildflowers; ` +
    `${String(species.filter((s) => s.sensitive).length)} sensitive`,
);
for (const [gap, n] of Object.entries(gaps)) console.log(`  ${gap}: ${String(n)}`);

if (errors.length > 0) {
  console.error(`\n${String(errors.length)} problems:\n${errors.map((e) => `  ${e}`).join('\n')}`);
  process.exit(1);
}
// One species field per line, each presence row on one line: diffs show what changed
const json = JSON.stringify(pack, null, 1).replace(/\[\n[\d.,\n ]+\]/g, (list) =>
  JSON.stringify(JSON.parse(list)),
);
writeFileSync(join(PACK_DIR, 'pack.json'), `${json}\n`);
console.log(`Wrote data/pack/pack.json`);
