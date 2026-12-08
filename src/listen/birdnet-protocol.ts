/** Messages between the page and src/listen/birdnet.worker.ts. */

export type BirdnetRequest =
  | {
      type: 'init';
      model: ArrayBuffer;
      geoModel: ArrayBuffer;
      input: string;
      output: string;
      geoInput: string;
      geoOutput: string;
    }
  | { type: 'predict'; id: number; audio: Float32Array }
  | { type: 'geo'; id: number; lat: number; lon: number; week: number };

export type BirdnetResponse =
  | { type: 'ready'; sessionMs: number; geoSessionMs: number; backend: string }
  | { type: 'scores'; id: number; scores: Float32Array; ms: number }
  | { type: 'error'; id: number | null; message: string };
