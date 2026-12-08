import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { StreamResampler, resampleAll } from './resample';

function tone(frequency: number, rate: number, seconds: number): Float32Array {
  const out = new Float32Array(Math.round(rate * seconds));
  for (let i = 0; i < out.length; i++) out[i] = Math.sin((2 * Math.PI * frequency * i) / rate);
  return out;
}

function rms(signal: Float32Array): number {
  let sum = 0;
  for (const x of signal) sum += x * x;
  return Math.sqrt(sum / signal.length);
}

/** Amplitude of one frequency in the signal (a single DFT bin). */
function amplitudeAt(signal: Float32Array, frequency: number, rate: number): number {
  let re = 0;
  let im = 0;
  for (let i = 0; i < signal.length; i++) {
    const phase = (2 * Math.PI * frequency * i) / rate;
    re += (signal[i] ?? 0) * Math.cos(phase);
    im -= (signal[i] ?? 0) * Math.sin(phase);
  }
  return (2 * Math.hypot(re, im)) / signal.length;
}

/** Drops the start-up transient and the unfinished tail. */
function steady(signal: Float32Array, rate: number): Float32Array {
  const edge = Math.round(rate * 0.05);
  return signal.subarray(edge, signal.length - edge);
}

describe('StreamResampler', () => {
  test.each([48000, 44100])(
    'keeps a 1 kHz tone at 1 kHz and full amplitude (%i Hz → 32 kHz)',
    (rate) => {
      const out = steady(resampleAll(tone(1000, rate, 1), rate, 32000), 32000);
      expect(amplitudeAt(out, 1000, 32000)).toBeCloseTo(1, 2);
      expect(amplitudeAt(out, 1500, 32000)).toBeLessThan(0.01);
    },
  );

  test.each([48000, 44100])(
    'keeps birdsong frequencies: an 8 kHz tone survives (%i Hz)',
    (rate) => {
      const out = steady(resampleAll(tone(8000, rate, 1), rate, 32000), 32000);
      expect(amplitudeAt(out, 8000, 32000)).toBeGreaterThan(0.98);
    },
  );

  test.each([48000, 44100])(
    'removes content above 16 kHz instead of folding it back (%i Hz)',
    (rate) => {
      // Without the low-pass, 20 kHz would alias to 12 kHz, right where birds sing
      const out = steady(resampleAll(tone(20000, rate, 1), rate, 32000), 32000);
      expect(rms(out)).toBeLessThan(0.001);
    },
  );

  test('produces 32 000 samples per second of input, less the look-ahead', () => {
    const resampler = new StreamResampler(48000, 32000);
    const out = resampler.process(new Float32Array(48000));
    expect(out.length).toBeGreaterThan(32000 - 64);
    expect(out.length).toBeLessThanOrEqual(32000);
  });

  test('a whole recording keeps its full length, so the last window is not lost', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(44100, 48000, 96000, 16000),
        fc.integer({ min: 1, max: 20000 }),
        (rate, length) => {
          const out = resampleAll(new Float32Array(length), rate, 32000);
          expect(out.length).toBe(Math.ceil((length * 32000) / rate));
        },
      ),
      { numRuns: 100 },
    );
    expect(resampleAll(new Float32Array(48000 * 120), 48000, 32000).length).toBe(32000 * 120);
  });

  test('passes audio through unchanged when the rates match', () => {
    const input = tone(440, 32000, 0.1);
    expect(resampleAll(input, 32000, 32000)).toEqual(input);
  });

  test('gives the same output however the input is split into chunks', () => {
    const rates = fc.constantFrom(44100, 48000, 96000, 16000);
    const chunkSizes = fc.array(fc.integer({ min: 1, max: 700 }), { minLength: 1, maxLength: 30 });
    fc.assert(
      fc.property(rates, chunkSizes, (rate, sizes) => {
        const total = sizes.reduce((a, b) => a + b, 0);
        const input = new Float32Array(total).map((_, i) => Math.sin(i * 0.37) * 0.5);
        const whole = resampleAll(input, rate, 32000);

        const resampler = new StreamResampler(rate, 32000);
        const parts: number[] = [];
        let offset = 0;
        for (const size of sizes) {
          parts.push(...resampler.process(input.subarray(offset, offset + size)));
          offset += size;
        }
        parts.push(...resampler.flush());
        expect(parts.length).toBe(whole.length);
        parts.forEach((x, i) => {
          expect(x).toBeCloseTo(whole[i] ?? NaN, 5);
        });
      }),
      { numRuns: 60 },
    );
  });

  test('rejects impossible sample rates', () => {
    expect(() => new StreamResampler(0, 32000)).toThrow(RangeError);
  });
});
