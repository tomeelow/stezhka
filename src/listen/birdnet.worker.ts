/**
 * BirdNET+ V3.0 and its geomodel on ONNX Runtime Web (WebAssembly, one thread), off the
 * main thread. The page sends the model bytes, so all network and caching stays in
 * src/clients/models.ts.
 */
import * as ort from 'onnxruntime-web/wasm';
import type { BirdnetRequest, BirdnetResponse } from './birdnet-protocol';

// One thread: multi-threading needs cross-origin isolation, which the app doesn't set up.
ort.env.wasm.numThreads = 1;

interface Session {
  session: ort.InferenceSession;
  input: string;
  output: string;
}

let audio: Session | null = null;
let geo: Session | null = null;

function reply(message: BirdnetResponse, transfer: Transferable[] = []): void {
  self.postMessage(message, transfer);
}

async function run(session: Session, data: Float32Array, dims: number[]): Promise<Float32Array> {
  const result = await session.session.run({
    [session.input]: new ort.Tensor('float32', data, dims),
  });
  const output = result[session.output];
  if (!output) throw new Error(`The model has no output named ${session.output}`);
  if (!(output.data instanceof Float32Array)) throw new Error('Expected float32 scores');
  return output.data.slice();
}

async function handle(request: BirdnetRequest): Promise<void> {
  switch (request.type) {
    case 'init': {
      let started = performance.now();
      const session = await ort.InferenceSession.create(new Uint8Array(request.model), {
        executionProviders: ['wasm'],
      });
      audio = { session, input: request.input, output: request.output };
      const sessionMs = performance.now() - started;

      if (!request.geo) {
        reply({ type: 'ready', sessionMs, geoSessionMs: null, backend: 'wasm' });
        return;
      }
      started = performance.now();
      const geoSession = await ort.InferenceSession.create(new Uint8Array(request.geo.model), {
        executionProviders: ['wasm'],
        // Turns the INT8 weights into float once, at load, instead of on every run
        extra: { session: { disable_quant_qdq: '1' } },
      });
      geo = { session: geoSession, input: request.geo.input, output: request.geo.output };
      reply({
        type: 'ready',
        sessionMs,
        geoSessionMs: performance.now() - started,
        backend: 'wasm',
      });
      return;
    }
    case 'predict': {
      if (!audio) throw new Error('BirdNET is not loaded');
      const started = performance.now();
      const scores = await run(audio, request.audio, [1, request.audio.length]);
      reply({ type: 'scores', id: request.id, scores, ms: performance.now() - started }, [
        scores.buffer,
      ]);
      return;
    }
    case 'geo': {
      if (!geo) throw new Error('The geomodel is not loaded');
      const started = performance.now();
      const scores = await run(
        geo,
        Float32Array.from([request.lat, request.lon, request.week]),
        [1, 3],
      );
      reply({ type: 'scores', id: request.id, scores, ms: performance.now() - started }, [
        scores.buffer,
      ]);
      return;
    }
  }
}

self.onmessage = (event: MessageEvent<BirdnetRequest>) => {
  const request = event.data;
  handle(request).catch((error: unknown) => {
    reply({
      type: 'error',
      id: request.type === 'init' ? null : request.id,
      message: error instanceof Error ? error.message : String(error),
    });
  });
};
