import {
  birdnetLabels,
  geoIndex,
  modelManifest,
  type BirdnetLabel,
  type ModelFile,
  type ModelManifest,
} from './model-manifest';

/**
 * Model files from /models/: fetched once, checked against the manifest's SHA-256, and
 * kept in Cache Storage so Listen works offline. The service worker leaves /models/ to
 * this module.
 */

const CACHE_NAME = 'stezhka-models-v1';
const BASE = `${import.meta.env.BASE_URL}models/`;

export interface Progress {
  loaded: number;
  total: number;
}

export interface Fetched {
  data: ArrayBuffer;
  fromCache: boolean;
  ms: number;
}

export async function loadManifest(): Promise<ModelManifest> {
  // Always revalidated, so a new model version is noticed when online
  const response = await fetch(`${BASE}manifest.json`, { cache: 'no-cache' }).catch(() => null);
  if (response?.ok) {
    const manifest = modelManifest.parse(await response.json());
    const cache = await caches.open(CACHE_NAME);
    await cache.put(`${BASE}manifest.json`, new Response(JSON.stringify(manifest)));
    return manifest;
  }
  const cached = await (await caches.open(CACHE_NAME)).match(`${BASE}manifest.json`);
  if (!cached) throw new Error('No model manifest: run `pnpm fetch-models`, or go online once');
  return modelManifest.parse(await cached.json());
}

export async function isCached(file: ModelFile): Promise<boolean> {
  return (await (await caches.open(CACHE_NAME)).match(BASE + file.path)) !== undefined;
}

export async function fetchModelFile(
  file: ModelFile,
  onProgress?: (progress: Progress) => void,
): Promise<Fetched> {
  const started = performance.now();
  const cache = await caches.open(CACHE_NAME);
  const url = BASE + file.path;
  const cached = await cache.match(url);
  if (cached) {
    return { data: await cached.arrayBuffer(), fromCache: true, ms: performance.now() - started };
  }

  const response = await fetch(url);
  if (!response.ok || !response.body)
    throw new Error(`${file.path}: HTTP ${String(response.status)}`);
  const data = await readWithProgress(response.body, file.size, onProgress);
  const actual = await sha256Hex(data);
  if (actual !== file.sha256) throw new Error(`${file.path}: checksum mismatch, not cached`);
  await cache.put(url, new Response(data));
  return { data, fromCache: false, ms: performance.now() - started };
}

/**
 * Puts a file the service worker caches at runtime (ONNX Runtime's WebAssembly) into its
 * cache now. On a first visit the service worker doesn't control the page yet; Chromium
 * still routes the model worker's fetch through it, but not every browser does, and then
 * the model would be cached while the runtime that runs it was not.
 */
export async function keepForOffline(url: string, cacheName: string): Promise<void> {
  const cache = await caches.open(cacheName);
  if (await cache.match(url)) return;
  await cache.add(url);
}

export async function fetchLabels(manifest: ModelManifest): Promise<BirdnetLabel[]> {
  const { data } = await fetchModelFile(manifest.birdnet.labels);
  return birdnetLabels.parse(JSON.parse(new TextDecoder().decode(data)));
}

export async function fetchGeoIndex(manifest: ModelManifest): Promise<number[]> {
  const { data } = await fetchModelFile(manifest.geo.index);
  return geoIndex.parse(JSON.parse(new TextDecoder().decode(data)));
}

export async function sha256Hex(data: ArrayBuffer): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', data));
  return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

async function readWithProgress(
  body: ReadableStream<Uint8Array>,
  total: number,
  onProgress?: (progress: Progress) => void,
): Promise<ArrayBuffer> {
  const out = new Uint8Array(total);
  const reader = body.getReader();
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    if (loaded + value.length > total) throw new Error('Download is larger than the manifest says');
    out.set(value, loaded);
    loaded += value.length;
    onProgress?.({ loaded, total });
  }
  if (loaded !== total)
    throw new Error(`Download ended early (${String(loaded)} of ${String(total)} bytes)`);
  return out.buffer;
}
