import type { BirdnetLabel, ModelManifest } from '../clients/model-manifest';
// The same hashed asset ONNX Runtime's bundle loads in the worker
import runtimeUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import {
  fetchLabels,
  fetchModelFile,
  isCached,
  keepForOffline,
  loadManifest,
  type Progress,
} from '../clients/models';
import { RUNTIME_CACHE } from '../config/offline';
import { BirdnetEngine } from './birdnet-engine';
import { birdMask } from './events';
import { log } from '../log';

/** BirdNET+, started in its worker, with its labels: what a Listen session needs. */
export interface BirdModel {
  manifest: ModelManifest;
  engine: BirdnetEngine;
  labels: BirdnetLabel[];
  birds: Uint8Array;
}

/** Whether the model is already on the device, and its download size if not. */
export async function birdModelStatus(): Promise<{ cached: boolean; bytes: number }> {
  const manifest = await loadManifest();
  const files = [manifest.birdnet.model, manifest.birdnet.labels];
  const cached = (await Promise.all(files.map(isCached))).every(Boolean);
  return { cached, bytes: files.reduce((sum, file) => sum + file.size, 0) };
}

let loading: Promise<BirdModel> | null = null;

/**
 * Fetches (or reads from the cache) and starts the model, once per page load: it stays
 * warm when the user leaves Listen and comes back.
 */
export function loadBirdModel(onProgress: (progress: Progress) => void): Promise<BirdModel> {
  loading ??= (async () => {
    const manifest = await loadManifest();
    const [model, labels] = await Promise.all([
      fetchModelFile(manifest.birdnet.model, onProgress),
      fetchLabels(manifest),
    ]);
    const engine = new BirdnetEngine(manifest, model.data);
    const ready = await engine.ready;
    await keepForOffline(new URL(runtimeUrl, location.href).href, RUNTIME_CACHE);
    log.info('BirdNET ready', {
      version: manifest.birdnet.version,
      fromCache: model.fromCache,
      fetchMs: Math.round(model.ms),
      sessionMs: Math.round(ready.sessionMs),
    });
    return { manifest, engine, labels, birds: birdMask(labels) };
  })().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}
