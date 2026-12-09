import type { ModelManifest } from '../clients/model-manifest';
import type { BirdnetRequest, BirdnetResponse } from './birdnet-protocol';

export interface Ready {
  sessionMs: number;
  geoSessionMs: number | null;
  backend: string;
}

export interface Scores {
  scores: Float32Array;
  ms: number;
}

interface Pending {
  resolve: (scores: Scores) => void;
  reject: (error: Error) => void;
}

/** The page's handle on the BirdNET worker: one promise per request. */
export class BirdnetEngine {
  private readonly worker = new Worker(new URL('./birdnet.worker.ts', import.meta.url), {
    type: 'module',
  });
  private readonly pending = new Map<number, Pending>();
  private nextId = 1;
  readonly ready: Promise<Ready>;

  constructor(manifest: ModelManifest, model: ArrayBuffer, geoModel: ArrayBuffer | null = null) {
    this.ready = new Promise((resolve, reject) => {
      this.worker.onmessage = (event: MessageEvent<BirdnetResponse>) => {
        const message = event.data;
        if (message.type === 'ready') {
          resolve(message);
        } else if (message.type === 'error' && message.id === null) {
          reject(new Error(message.message));
        } else {
          this.settle(message);
        }
      };
      this.worker.onerror = (event) => {
        reject(new Error(event.message));
      };
    });
    this.send(
      {
        type: 'init',
        model,
        input: manifest.birdnet.input,
        output: manifest.birdnet.output,
        geo: geoModel && {
          model: geoModel,
          input: manifest.geo.input,
          output: manifest.geo.output,
        },
      },
      geoModel ? [model, geoModel] : [model],
    );
  }

  /** Scores for one window of audio at the model's sample rate. */
  predict(audio: Float32Array): Promise<Scores> {
    const id = this.nextId++;
    const copy = audio.slice();
    return this.request(id, { type: 'predict', id, audio: copy }, [copy.buffer]);
  }

  /** How likely each geomodel species is at this place and week. */
  geo(lat: number, lon: number, week: number): Promise<Scores> {
    const id = this.nextId++;
    return this.request(id, { type: 'geo', id, lat, lon, week });
  }

  terminate(): void {
    this.worker.terminate();
    this.pending.forEach((p) => {
      p.reject(new Error('BirdNET stopped'));
    });
    this.pending.clear();
  }

  private request(id: number, message: BirdnetRequest, transfer: Transferable[] = []) {
    return new Promise<Scores>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.send(message, transfer);
    });
  }

  private send(message: BirdnetRequest, transfer: Transferable[] = []): void {
    this.worker.postMessage(message, transfer);
  }

  private settle(message: BirdnetResponse): void {
    if (message.type === 'ready' || message.id === null) return;
    const pending = this.pending.get(message.id);
    if (!pending) return;
    this.pending.delete(message.id);
    if (message.type === 'scores') pending.resolve({ scores: message.scores, ms: message.ms });
    else pending.reject(new Error(message.message));
  }
}
