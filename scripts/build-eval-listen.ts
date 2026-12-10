/**
 * Builds a Listen evaluation set for one season, data/eval/listen-<season>.json: recordings
 * of the pack's commonest birds of that season from xeno-canto, scored by BirdNET+ exactly as Listen scores an event (the
 * same windows, hits and aggregation from src/listen/events.ts). Recordings stay in
 * .cache/xc/; the set keeps only scores, truths and each recording's licence.
 *
 * Usage:
 *   pnpm eval-set:listen [winter|spring]  needs XENO_CANTO_API_KEY in .env (default winter)
 *   pnpm eval-set:listen --local <audio file> "<Latin name>"
 *                                         scores one recording, no key needed
 * Then: pnpm eval data/eval/listen-<season>.json [--write]
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import { LISTEN } from '../src/config/listen.ts';
import { SPRING_RUN_WEEKS, SPRING_WEEKS, WINTER_WEEKS } from '../src/config/region.ts';
import { windowStarts } from '../src/listen/birdnet.ts';
import {
  birdHits,
  birdMask,
  heardIn,
  mainSinger,
  ownHits,
  singers,
  taxonIdOf,
  type WindowResult,
} from '../src/listen/events.ts';
import { resampleAll } from '../src/listen/resample.ts';
import { pack as packSchema } from '../src/pack/schema.ts';
import { bestRun, seasonMean } from '../src/pack/season.ts';
import { loadNodeBirdnet, type NodeBirdnet } from './lib/birdnet-node.ts';
import { decodeAudio } from './lib/decode.ts';
import { ROOT } from './lib/download.ts';
import { evalSet, type EvalSet } from './lib/eval-set.ts';

const SPECIES = 40; // the commonest birds of the season in the pack
const PER_SPECIES = 5;
const MAX_LENGTH_S = 60;
const DECODE_RATE = 48000; // as a phone records; resampled like Listen resamples
const TIME_ZONE = 'Europe/Warsaw';
const COUNTRIES = ['poland', 'germany', 'lithuania', 'czech', 'slovakia', 'belarus'];
const CACHE = join(ROOT, '.cache', 'xc');

/**
 * Which birds a season's set covers, ranked as the pack chose them (winter by its mean,
 * spring by its best four weeks, so migrants count), and which recordings come first
 */
const SEASONS = {
  winter: {
    rank: (presence: number[]) => seasonMean(presence, WINTER_WEEKS),
    months: new Set([11, 12, 1, 2, 3]),
  },
  spring: {
    rank: (presence: number[]) => bestRun(presence, SPRING_WEEKS, SPRING_RUN_WEEKS),
    months: new Set([3, 4, 5, 6]),
  },
} as const;

/** Where xeno-canto files a bird under another genus than BirdNET's taxonomy */
const XENO_CANTO_NAMES: Record<string, string> = {
  'Nannus troglodytes': 'Troglodytes troglodytes',
  'Schoeniclus schoeniclus': 'Emberiza schoeniclus',
};
type Season = keyof typeof SEASONS;
const isSeason = (name: string): name is Season => name in SEASONS;

const recording = z.object({
  id: z.string(),
  gen: z.string(),
  sp: z.string(),
  rec: z.string(),
  cnt: z.string(),
  file: z.string(),
  lic: z.string(),
  q: z.string(),
  length: z.string(),
  date: z.string(),
  time: z.string(),
});
type Recording = z.infer<typeof recording>;
const page = z.object({ numPages: z.number(), recordings: z.array(recording) });

const seconds = (length: string) =>
  length.split(':').reduce((total, part) => total * 60 + Number(part), 0);

/** Local wall time in Warsaw to a UTC instant (the recording's own clock, as the diary would) */
function warsawInstant(date: string, time: string): string {
  const [y = 2000, mo = 1, d = 1] = date.split('-').map(Number);
  const [h = 12, mi = 0] = /^\d{1,2}:\d{2}$/.test(time) ? time.split(':').map(Number) : [12, 0];
  const guess = Date.UTC(y, mo - 1, Math.max(d, 1), h, mi);
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
  }).formatToParts(new Date(guess));
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0);
  const shown = Date.UTC(
    part('year'),
    part('month') - 1,
    part('day'),
    part('hour'),
    part('minute'),
  );
  return new Date(guess - (shown - guess)).toISOString();
}

/**
 * One recording scored as Listen scores a singer: its first `maxEventS`, window by window,
 * split into singers as the app splits an event, and the singer heard longest kept (a
 * recording is labelled with the bird it was made for, usually the one heard most)
 */
async function score(audio: Float32Array, birdnet: NodeBirdnet, birds: Uint8Array) {
  const { sampleRate, windowSeconds } = birdnet.manifest.birdnet;
  const pcm = resampleAll(audio, DECODE_RATE, sampleRate).subarray(
    0,
    LISTEN.maxEventS * sampleRate,
  );
  const size = sampleRate * windowSeconds;
  const padded = new Float32Array(Math.max(size, pcm.length));
  padded.set(pcm);
  const windows: WindowResult[] = [];
  for (const start of windowStarts(padded.length, size, LISTEN.hopS * sampleRate)) {
    const scores = await birdnet.predict(padded.slice(start, start + size));
    windows.push({
      startS: start / sampleRate,
      endS: (start + size) / sampleRate,
      hits: birdHits(scores, birds, LISTEN),
    });
  }
  const recording = { id: 'recording', startS: 0, endS: windows.at(-1)?.endS ?? 0, windows };
  const main = mainSinger(singers(recording, LISTEN), LISTEN);
  if (!main) return [];
  return heardIn(ownHits(main), LISTEN.detectScore, LISTEN.candidatesPerWindow).map((heard) => ({
    taxonId: taxonIdOf(birdnet.labels[heard.label]?.sci ?? ''),
    score: Math.round(heard.score * 1e4) / 1e4,
  }));
}

/** xeno-canto answers a long run of requests with the odd 502: try again, a little later */
async function fetchRetrying(url: string, tries = 4): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url);
    if (response.status < 500 || attempt >= tries) return response;
    await new Promise((resolve) => setTimeout(resolve, 2000 * attempt));
  }
}

async function search(
  key: string,
  latin: string,
  months: ReadonlySet<number>,
): Promise<Recording[]> {
  const [genus = '', epithet = ''] = latin.split(' ');
  const found: Recording[] = [];
  for (const country of COUNTRIES) {
    const query = `gen:${genus} sp:${epithet} cnt:${country} grp:birds`;
    const url = `https://xeno-canto.org/api/3/recordings?query=${encodeURIComponent(query)}&key=${key}`;
    const response = await fetchRetrying(url);
    if (!response.ok) throw new Error(`xeno-canto: HTTP ${String(response.status)} for ${query}`);
    const usable = page
      .parse(await response.json())
      .recordings.filter(
        (r) =>
          !r.lic.includes('-nd') &&
          ['A', 'B'].includes(r.q) &&
          seconds(r.length) <= MAX_LENGTH_S &&
          r.file.startsWith('https://'),
      );
    // The season's own recordings first: what Listen hears then
    const month = (r: Recording) => Number(r.date.split('-')[1]);
    found.push(...usable.toSorted((a, b) => +!months.has(month(a)) - +!months.has(month(b))));
    if (found.length >= PER_SPECIES) break;
  }
  return found.slice(0, PER_SPECIES);
}

async function fetchRecording(r: Recording): Promise<Uint8Array> {
  const path = join(CACHE, `XC${r.id}.audio`);
  if (existsSync(path)) return readFileSync(path);
  const response = await fetchRetrying(r.file);
  if (!response.ok) throw new Error(`XC${r.id}: HTTP ${String(response.status)}`);
  const data = new Uint8Array(await response.arrayBuffer());
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(path, data);
  return data;
}

const birdnet = await loadNodeBirdnet();
const birds = birdMask(birdnet.labels);
const args = process.argv.slice(2);

if (args[0] === '--local') {
  const [, file, latin] = args;
  if (!file || !latin) throw new Error('Usage: --local <audio file> "<Latin name>"');
  const [audio] = await decodeAudio([readFileSync(file)], DECODE_RATE);
  if (!audio) throw new Error('Nothing decoded');
  console.log({ truth: taxonIdOf(latin), scores: await score(audio, birdnet, birds) });
  process.exit(0);
}

const seasonName = args[0] ?? 'winter';
if (!isSeason(seasonName)) {
  console.error(`Unknown season "${seasonName}": one of ${Object.keys(SEASONS).join(', ')}`);
  process.exit(2);
}
const season = SEASONS[seasonName];
const out = join(ROOT, 'data', 'eval', `listen-${seasonName}.json`);

const key = process.env.XENO_CANTO_API_KEY ?? '';
if (key === '') {
  console.error('XENO_CANTO_API_KEY is empty: add your key from xeno-canto.org/account to .env');
  process.exit(2);
}

const pack = packSchema.parse(
  JSON.parse(readFileSync(join(ROOT, 'data', 'pack', 'pack.json'), 'utf8')),
);
const species = pack.species
  .filter((s) => s.findBy.includes('listen'))
  .toSorted((a, b) => season.rank(b.presence) - season.rank(a.presence))
  .slice(0, SPECIES);

const items: EvalSet['items'] = [];
const sources: EvalSet['sources'] = [];
for (const s of species) {
  const recordings = await search(key, XENO_CANTO_NAMES[s.latin] ?? s.latin, season.months);
  console.log(`${s.latin}: ${String(recordings.length)} recordings`);
  const files = await Promise.all(recordings.map(fetchRecording));
  const decoded = await decodeAudio(files, DECODE_RATE);
  for (const [i, r] of recordings.entries()) {
    const audio = decoded[i];
    if (!audio) continue;
    items.push({
      id: `xc${r.id}`,
      truth: s.id,
      observedAt: warsawInstant(r.date, r.time),
      timeZone: TIME_ZONE,
      scores: await score(audio, birdnet, birds),
    });
    sources.push({
      id: `xc${r.id}`,
      url: `https://xeno-canto.org/${r.id}`,
      licence: `https:${r.lic.replace(/^https?:/, '')}`,
      attribution: `${r.rec}, ${r.cnt}, ${r.date}`,
    });
  }
}

const set: EvalSet = evalSet.parse({
  name: `listen-${seasonName}`,
  identifier: 'listen',
  synthetic: false,
  about:
    `xeno-canto recordings of the ${String(species.length)} commonest ${seasonName} birds of the pack ` +
    `(central Europe, A or B quality, no ND licences), each scored as one Listen event: ` +
    `its first ${String(LISTEN.maxEventS)} s in ${String(LISTEN.hopS)} s hops, split into singers ` +
    `and scored for the one heard longest`,
  sources,
  items,
});
writeFileSync(out, `${JSON.stringify(set, null, 1)}\n`);
console.log(`Wrote ${String(items.length)} items to data/eval/listen-${seasonName}.json`);
