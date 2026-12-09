import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { Recording } from './recording';
import { encodeWav } from './wav';

describe('Recording', () => {
  test('slices across chunks exactly as if it were one array', () => {
    fc.assert(
      fc.property(
        fc.array(fc.integer({ min: 0, max: 40 }), { maxLength: 8 }),
        fc.integer({ min: -5, max: 200 }),
        fc.integer({ min: -5, max: 200 }),
        (sizes, from, to) => {
          const recording = new Recording(10, 1000);
          let next = 0;
          for (const size of sizes)
            recording.append(Float32Array.from({ length: size }, () => next++));
          const whole = Array.from({ length: next }, (_, i) => i);
          const expected = from < to ? whole.slice(Math.max(0, from), Math.max(0, to)) : [];
          expect(Array.from(recording.slice(from, to))).toEqual(expected);
        },
      ),
    );
  });

  test('stops at its capacity and says so', () => {
    const recording = new Recording(10, 2);
    expect(recording.append(new Float32Array(15))).toBe(true);
    expect(recording.append(new Float32Array(15))).toBe(false);
    expect(recording.length).toBe(20);
    expect(recording.seconds).toBe(2);
    expect(recording.append(new Float32Array(1))).toBe(false);
  });

  test('between() takes seconds', () => {
    const recording = new Recording(4, 10);
    recording.append(Float32Array.from({ length: 12 }, (_, i) => i));
    expect(Array.from(recording.between(1, 2))).toEqual([4, 5, 6, 7]);
  });
});

describe('encodeWav', () => {
  test('writes a 16-bit mono PCM header and clipped samples', () => {
    const wav = new DataView(encodeWav(Float32Array.from([0, 1, -1, 2, -0.5]), 32000));
    const text = (offset: number) =>
      String.fromCharCode(...Array.from({ length: 4 }, (_, i) => wav.getUint8(offset + i)));
    expect([text(0), text(8), text(12), text(36)]).toEqual(['RIFF', 'WAVE', 'fmt ', 'data']);
    expect(wav.getUint32(4, true)).toBe(36 + 10);
    expect(wav.getUint16(22, true)).toBe(1);
    expect(wav.getUint32(24, true)).toBe(32000);
    expect(wav.getUint16(34, true)).toBe(16);
    expect(wav.getUint32(40, true)).toBe(10);
    expect([0, 1, 2, 3, 4].map((i) => wav.getInt16(44 + i * 2, true))).toEqual([
      0, 32767, -32768, 32767, -16384,
    ]);
  });
});
