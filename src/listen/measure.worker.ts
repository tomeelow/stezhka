/** Measures songs off the main thread: many short FFTs per event (see ./measure.ts). */
import { MEASURE } from '../config/listen';
import { measureSong, type Measurement } from './measure';

export interface MeasureRequest {
  id: number;
  samples: Float32Array;
  sampleRate: number;
}

export interface MeasureResponse {
  id: number;
  measurement: Measurement | null;
}

self.onmessage = (event: MessageEvent<MeasureRequest>) => {
  const { id, samples, sampleRate } = event.data;
  const response: MeasureResponse = { id, measurement: measureSong(samples, sampleRate, MEASURE) };
  self.postMessage(response);
};
