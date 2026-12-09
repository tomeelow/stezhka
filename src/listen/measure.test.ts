import { describe, expect, test } from 'vitest';
import { MEASURE } from '../config/listen';
import { random } from '../ui/draw/wobble';
import { fft, measureSong } from './measure';

const RATE = 32000;

/** Quiet noise, with tone bursts of `hz` lasting `lengthS`, starting at each of `starts`. */
function song(seconds: number, hz: number, starts: number[], lengthS = 0.2): Float32Array {
  const next = random(`noise-${String(hz)}`);
  const out = new Float32Array(seconds * RATE);
  for (let i = 0; i < out.length; i++) out[i] = (next() - 0.5) * 0.002;
  for (const start of starts) {
    const from = Math.round(start * RATE);
    for (let i = 0; i < lengthS * RATE; i++)
      out[from + i] = (out[from + i] ?? 0) + 0.3 * Math.sin((2 * Math.PI * hz * i) / RATE);
  }
  return out;
}

describe('fft', () => {
  test('finds a pure tone in its bin', () => {
    const n = 64;
    const re = Float64Array.from({ length: n }, (_, i) => Math.cos((2 * Math.PI * 5 * i) / n));
    const im = new Float64Array(n);
    fft(re, im);
    const magnitude = Array.from(re, (r, i) => Math.hypot(r, im[i] ?? 0));
    expect(magnitude[5]).toBeCloseTo(n / 2, 6);
    expect(magnitude[59]).toBeCloseTo(n / 2, 6);
    expect(magnitude[4]).toBeCloseTo(0, 6);
  });
});

describe('measureSong', () => {
  test('a steady 4 kHz call: its band, each phrase, and the beat', () => {
    const starts = [0.5, 1.0, 1.5, 2.0, 2.5];
    const m = measureSong(song(3.5, 4000, starts), RATE, MEASURE);
    expect(m).not.toBeNull();
    expect(m?.lowHz).toBeGreaterThanOrEqual(3700);
    expect(m?.highHz).toBeLessThanOrEqual(4300);
    expect(m?.phrases).toHaveLength(5);
    m?.phrases.forEach((phrase, i) => {
      expect(phrase.startS).toBeCloseTo(starts[i] ?? 0, 1);
      expect(phrase.endS - phrase.startS).toBeCloseTo(0.2, 1);
    });
    expect(m?.repeatEveryS).toBe(0.5);
  });

  test('uneven phrases have no beat', () => {
    const m = measureSong(song(4, 6000, [0.2, 0.5, 1.8, 2.1, 3.5]), RATE, MEASURE);
    expect(m?.phrases).toHaveLength(5);
    expect(m?.repeatEveryS).toBeNull();
  });

  test('two phrases are too few for a beat', () => {
    expect(measureSong(song(3, 5000, [0.5, 1.5]), RATE, MEASURE)?.repeatEveryS).toBeNull();
  });

  test('rumble below the bird band is not song', () => {
    expect(measureSong(song(3, 300, [0.5, 1.0, 1.5, 2.0]), RATE, MEASURE)).toBeNull();
  });

  test('noise alone measures nothing', () => {
    expect(measureSong(song(3, 4000, []), RATE, MEASURE)).toBeNull();
  });

  test('a clip too short for three frames measures nothing', () => {
    expect(measureSong(new Float32Array(600), RATE, MEASURE)).toBeNull();
  });
});
