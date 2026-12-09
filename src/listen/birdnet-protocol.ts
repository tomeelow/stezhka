/** Messages between the page and src/listen/birdnet.worker.ts. */

export type BirdnetRequest =
  | {
      type: 'init';
      model: ArrayBuffer;
      input: string;
      output: string;
      /** Listen takes its place-and-season prior from the pack, so it skips the geomodel */
      geo: { model: ArrayBuffer; input: string; output: string } | null;
    }
  | { type: 'predict'; id: number; audio: Float32Array }
  | { type: 'geo'; id: number; lat: number; lon: number; week: number };

export type BirdnetResponse =
  | { type: 'ready'; sessionMs: number; geoSessionMs: number | null; backend: string }
  | { type: 'scores'; id: number; scores: Float32Array; ms: number }
  | { type: 'error'; id: number | null; message: string };
