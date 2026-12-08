/**
 * Downloads the bird models into public/models/, each pinned by URL and SHA-256, and
 * writes public/models/manifest.json for the app.
 *
 * Sources are the files BirdNET Live ships (birdnet-team/real-time-pwa pins the same
 * commits and hashes). Downloads are cached in .cache/models/, so repeat runs work offline.
 *
 * Usage: pnpm fetch-models
 */
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  modelManifest,
  type ModelFile,
  type ModelManifest,
} from '../src/clients/model-manifest.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = join(ROOT, '.cache', 'models');
const OUT = join(ROOT, 'public', 'models');

const LIVE_APP = 'birdnet-team/birdnet-live-app/c61c2ba5036d73f102cca9b54557184aee7dedab';
const GEOMODEL_RELEASE = 'birdnet-team/geomodel/releases/download/v4.0';
const WEBSITE = 'birdnet-team/birdnet-website/d70c211f91ba30b903d33466002fbacb78b181ec';

interface Upstream {
  url: string;
  name: string;
  sha256: string;
}

const UPSTREAM = {
  model: {
    // Git LFS: raw.githubusercontent.com would return the pointer file
    url: `https://media.githubusercontent.com/media/${LIVE_APP}/assets/models/BirdNET%2B_V3.0_Global_10K_FP16_BNL.onnx`,
    name: 'BirdNET+_V3.0_Global_10K_FP16_BNL.onnx',
    sha256: 'fa5611f56f8f84c0f36d6a40aed1e21e3abcf67340779dca084f4cccab8d1231',
  },
  labels: {
    url: `https://raw.githubusercontent.com/${LIVE_APP}/assets/models/BirdNET%2B_V3.0_Global_10K_FP16_BNL_Labels.csv`,
    name: 'BirdNET+_V3.0_Global_10K_FP16_BNL_Labels.csv',
    sha256: '755942fd8c919ed532b88604a01e402e61ecb951e12e5371f963b4793c22646d',
  },
  geoModel: {
    url: `https://github.com/${GEOMODEL_RELEASE}/BirdNET%2B_Geomodel_V4.0_Global_17K_INT8.onnx`,
    name: 'BirdNET+_Geomodel_V4.0_Global_17K_INT8.onnx',
    sha256: '2fb2e30c276dbc67015d1b89e2daf8726525a3bc834ee9d641650846e15b6641',
  },
  geoLabels: {
    url: `https://github.com/${GEOMODEL_RELEASE}/BirdNET%2B_Geomodel_V4.0_Global_17K_Labels.txt`,
    name: 'BirdNET+_Geomodel_V4.0_Global_17K_Labels.txt',
    sha256: 'd29ac5169565bc26c89ec406bc969937622f0e41500ef9a40b959a1ec5e83615',
  },
  sample: {
    url: `https://raw.githubusercontent.com/${WEBSITE}/public/audio/BirdNET_soundscape_32kHz.flac`,
    name: 'BirdNET_soundscape_32kHz.flac',
    sha256: '50c09b9e683cfdf81c40a522c3d86317419a714591f073d80c2101f390527526',
  },
} satisfies Record<string, Upstream>;

const sha256 = (data: Uint8Array): string => createHash('sha256').update(data).digest('hex');

async function download(file: Upstream): Promise<Buffer> {
  const cached = join(CACHE, file.name);
  if (existsSync(cached)) {
    const data = readFileSync(cached);
    if (sha256(data) === file.sha256) return data;
  }
  console.log(`Downloading ${file.name}`);
  const response = await fetch(file.url);
  if (!response.ok) throw new Error(`${file.name}: HTTP ${String(response.status)}`);
  const data = Buffer.from(await response.arrayBuffer());
  const actual = sha256(data);
  if (actual !== file.sha256) {
    throw new Error(`${file.name}: SHA-256 mismatch (got ${actual}, expected ${file.sha256})`);
  }
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(cached, data);
  return data;
}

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
  download(UPSTREAM.model),
  download(UPSTREAM.labels),
  download(UPSTREAM.geoModel),
  download(UPSTREAM.geoLabels),
  download(UPSTREAM.sample),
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
