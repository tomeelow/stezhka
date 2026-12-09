import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { blobPath, framePath, loopPath, random, rulePath } from './wobble';

const numbers = (path: string) => (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);

describe('seeded wobble', () => {
  it('draws the same shape for the same seed', () => {
    fc.assert(
      fc.property(fc.string(), (seed) => {
        expect(framePath(seed)).toBe(framePath(seed));
        expect(blobPath(seed)).toBe(blobPath(seed));
        expect(rulePath(seed)).toBe(rulePath(seed));
        expect(loopPath(seed)).toBe(loopPath(seed));
      }),
    );
  });

  it('draws different shapes for different seeds', () => {
    expect(framePath('sense-listen')).not.toBe(framePath('sense-snap'));
    expect(blobPath('wash-bird')).not.toBe(blobPath('wash-plant'));
  });

  it('keeps blobs and loops inside their box', () => {
    fc.assert(
      fc.property(fc.string(), (seed) => {
        for (const value of [...numbers(blobPath(seed)), ...numbers(loopPath(seed))]) {
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThanOrEqual(100);
        }
      }),
    );
  });

  it('keeps frames within twice the jitter of their box', () => {
    fc.assert(
      fc.property(fc.string(), fc.double({ min: 0, max: 4, noNaN: true }), (seed, jitter) => {
        for (const value of numbers(framePath(seed, jitter))) {
          expect(value).toBeGreaterThanOrEqual(-2 * jitter - 0.1);
          expect(value).toBeLessThanOrEqual(100 + 2 * jitter + 0.1);
        }
      }),
    );
  });

  it('gives random numbers in [0, 1)', () => {
    fc.assert(
      fc.property(fc.string(), (seed) => {
        const next = random(seed);
        for (let i = 0; i < 20; i++) {
          const value = next();
          expect(value).toBeGreaterThanOrEqual(0);
          expect(value).toBeLessThan(1);
        }
      }),
    );
  });
});
