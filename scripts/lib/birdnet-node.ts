import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as ort from 'onnxruntime-web/wasm';
import {
  birdnetLabels,
  modelManifest,
  type BirdnetLabel,
  type ModelManifest,
} from '../../src/clients/model-manifest.ts';
import { ROOT, sha256 } from './download.ts';

ort.env.wasm.numThreads = 1;

export interface NodeBirdnet {
  manifest: ModelManifest;
  labels: BirdnetLabel[];
  /** Raw per-class scores for one window at the model's rate */
  predict: (window: Float32Array) => Promise<Float32Array>;
}

/**
 * BirdNET+ in Node, from the files `pnpm fetch-models` wrote, on the same ONNX Runtime
 * WebAssembly build the app's worker uses.
 */
export async function loadNodeBirdnet(): Promise<NodeBirdnet> {
  const dir = join(ROOT, 'public', 'models');
  const manifest = modelManifest.parse(
    JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')),
  );
  const read = (file: { path: string; sha256: string }) => {
    const data = readFileSync(join(dir, file.path));
    if (sha256(data) !== file.sha256) throw new Error(`${file.path}: checksum mismatch`);
    return data;
  };
  const labels = birdnetLabels.parse(JSON.parse(read(manifest.birdnet.labels).toString('utf8')));
  const session = await ort.InferenceSession.create(read(manifest.birdnet.model), {
    executionProviders: ['wasm'],
  });
  const { input, output } = manifest.birdnet;
  return {
    manifest,
    labels,
    predict: async (window) => {
      const result = await session.run({
        [input]: new ort.Tensor('float32', window, [1, window.length]),
      });
      const scores = result[output]?.data;
      if (!(scores instanceof Float32Array)) throw new Error('Expected float32 scores');
      return scores;
    },
  };
}
