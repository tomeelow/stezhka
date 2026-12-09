/**
 * Downloads the bird models into public/models/, each pinned by URL and SHA-256, and
 * writes public/models/manifest.json for the app.
 *
 * Sources are the files BirdNET Live ships (birdnet-team/real-time-pwa pins the same
 * commits and hashes). Downloads are cached in .cache/models/, so repeat runs work offline.
 *
 * Usage: pnpm fetch-models
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import {
  modelManifest,
  type ModelFile,
  type ModelManifest,
} from '../src/clients/model-manifest.ts';
import { download, ROOT, sha256, type Upstream } from './lib/download.ts';
import { LIVE_APP, UPSTREAM, WEBSITE } from './lib/upstream.ts';

const CACHE = join(ROOT, '.cache', 'models');
const OUT = join(ROOT, 'public', 'models');

const fetchModel = (file: Upstream) => download(file, CACHE);

function write(path: string, data: Uint8Array | string): ModelFile {
  const bytes = typeof data === 'string' ? Buffer.from(data) : data;
  const full = join(OUT, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, bytes);
  return { path, size: bytes.length, sha256: sha256(bytes) };
}

/** BirdNET's labels CSV: idx;birdnet_id;sci_name;com_name;class */
function parseLabels(csv: string): { id: string; sci: string; en: string; group: string }[] {
  const rows = csv.trim().split('\n').slice(1);
  return rows.map((row, i) => {
    const [idx, id, sci, en, group] = row.split(';');
    if (Number(idx) !== i || !id || !sci || !en || !group) {
      throw new Error(`Labels row ${String(i)} is malformed: ${row}`);
    }
    return { id, sci, en, group };
  });
}

/** For each geomodel output (TSV: birdnet_id, sci, en), the BirdNET label index or -1. */
function geoToLabels(tsv: string, labels: { id: string }[]): number[] {
  const byId = new Map(labels.map((label, i) => [label.id, i]));
  return tsv
    .trim()
    .split('\n')
    .map((row) => byId.get(row.split('\t')[0] ?? '') ?? -1);
}

const BIRDNET_SOURCE = {
  licence: 'Apache-2.0, with the BirdNET acceptable use policy',
  attribution:
    'BirdNET+ by the K. Lisa Yang Center for Conservation Bioacoustics and Chemnitz University of Technology',
};

const [model, labelsCsv, geoModel, geoLabels, sample] = await Promise.all([
  fetchModel(UPSTREAM.model),
  fetchModel(UPSTREAM.labels),
  fetchModel(UPSTREAM.geoModel),
  fetchModel(UPSTREAM.geoLabels),
  fetchModel(UPSTREAM.sample),
]);

const labels = parseLabels(labelsCsv.toString('utf8'));
const index = geoToLabels(geoLabels.toString('utf8'), labels);

const manifest: ModelManifest = {
  birdnet: {
    name: 'BirdNET+ V3.0 Global 10K FP16 (BirdNET Live build)',
    version: '3.0.1',
    sampleRate: 32000,
    windowSeconds: 3,
    input: 'input',
    output: 'predictions',
    model: write(`birdnet-v3/${UPSTREAM.model.name}`, model),
    labels: write('birdnet-v3/labels.json', JSON.stringify(labels)),
    source: {
      url: `https://github.com/${LIVE_APP.replace(/\/([0-9a-f]{40})$/, '/tree/$1')}/assets/models`,
      ...BIRDNET_SOURCE,
    },
  },
  geo: {
    name: 'BirdNET+ Geomodel V4.0 Global 17K INT8',
    version: '4.0',
    input: 'input',
    output: 'probabilities',
    model: write(`geo-v4/${UPSTREAM.geoModel.name}`, geoModel),
    index: write('geo-v4/index.json', JSON.stringify(index)),
    source: {
      url: 'https://github.com/birdnet-team/geomodel/releases/tag/v4.0',
      ...BIRDNET_SOURCE,
    },
  },
  sample: {
    name: 'BirdNET sample soundscape (2 min, 32 kHz)',
    file: write(`sample/${UPSTREAM.sample.name}`, sample),
    source: {
      url: `https://github.com/${WEBSITE.replace(/\/([0-9a-f]{40})$/, '/tree/$1')}/public/audio`,
      licence: 'MIT',
      attribution: 'BirdNET-Analyzer example soundscape, © 2024 birdnet-team',
    },
  },
};

write('manifest.json', JSON.stringify(modelManifest.parse(manifest), null, 2));
const located = index.filter((i) => i >= 0).length;
console.log(
  `BirdNET: ${String(labels.length)} classes, ${(model.length / 1e6).toFixed(1)} MB; ` +
    `geomodel: ${String(index.length)} outputs, ${String(located)} matched to BirdNET labels`,
);
