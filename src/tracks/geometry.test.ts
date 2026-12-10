import fc from 'fast-check';
import { describe, expect, test } from 'vitest';
import { coinScale, distance, fitEllipse, lineScale, roundness, type Point } from './geometry';

/** Points on an ellipse with full axes `major` × `minor`, turned by `angle`, round `center` */
function onEllipse(center: Point, major: number, minor: number, angle: number, n: number): Point[] {
  return Array.from({ length: n }, (_, i) => {
    const t = (2 * Math.PI * i) / n + 0.3;
    const u = (major / 2) * Math.cos(t);
    const v = (minor / 2) * Math.sin(t);
    return {
      x: center.x + u * Math.cos(angle) - v * Math.sin(angle),
      y: center.y + u * Math.sin(angle) + v * Math.cos(angle),
    };
  });
}

describe('fitting the coin', () => {
  test('a coin from straight above is a circle of its diameter', () => {
    const fitted = fitEllipse(onEllipse({ x: 400, y: 300 }, 120, 120, 0, 8));
    expect(fitted).not.toBeNull();
    expect(fitted?.major).toBeCloseTo(120, 6);
    expect(fitted?.minor).toBeCloseTo(120, 6);
    expect(fitted?.center.x).toBeCloseTo(400, 6);
    expect(fitted && roundness(fitted)).toBeCloseTo(1, 6);
  });

  test('any ellipse through five or more taps comes back with its axes and centre', () => {
    fc.assert(
      fc.property(
        fc.double({ min: 20, max: 400, noNaN: true }),
        fc.double({ min: 0.3, max: 1, noNaN: true }),
        fc.double({ min: 0, max: Math.PI, noNaN: true }),
        fc.integer({ min: 5, max: 12 }),
        (major, ratio, angle, n) => {
          const fitted = fitEllipse(onEllipse({ x: 1000, y: 800 }, major, major * ratio, angle, n));
          expect(fitted?.major).toBeCloseTo(major, 3);
          expect(fitted?.minor).toBeCloseTo(major * ratio, 3);
          expect(fitted?.center.y).toBeCloseTo(800, 3);
        },
      ),
    );
  });

  test('a tilted photo shows the coin as an oval', () => {
    const fitted = fitEllipse(onEllipse({ x: 0, y: 0 }, 100, 70, 0.4, 6));
    expect(fitted && roundness(fitted)).toBeCloseTo(0.7, 6);
  });

  test('wobbly taps still give about the right size', () => {
    const taps = onEllipse({ x: 500, y: 500 }, 200, 200, 0, 7).map((p, i) => ({
      x: p.x + (i % 2 ? 2 : -2),
      y: p.y + (i % 3 ? -1.5 : 1.5),
    }));
    const fitted = fitEllipse(taps);
    expect(fitted?.major).toBeGreaterThan(195);
    expect(fitted?.major).toBeLessThan(205);
  });

  test('fewer than five taps, or taps in a line, fit nothing', () => {
    expect(fitEllipse(onEllipse({ x: 0, y: 0 }, 100, 100, 0, 4))).toBeNull();
    expect(fitEllipse([0, 1, 2, 3, 4, 5].map((i) => ({ x: i * 10, y: i * 10 })))).toBeNull();
  });
});

describe('scale', () => {
  test('a 23 mm coin 115 px across makes 0.2 mm a pixel, tilted or not', () => {
    const flat = fitEllipse(onEllipse({ x: 0, y: 0 }, 115, 115, 0, 6));
    const tilted = fitEllipse(onEllipse({ x: 0, y: 0 }, 115, 80, 1, 6));
    expect(flat && coinScale(flat, 23)).toBeCloseTo(0.2, 6);
    expect(tilted && coinScale(tilted, 23)).toBeCloseTo(0.2, 6);
  });

  test('a palm 85 mm wide across 340 px makes 0.25 mm a pixel', () => {
    expect(lineScale({ x: 0, y: 0 }, { x: 340, y: 0 }, 85)).toBeCloseTo(0.25);
    expect(lineScale({ x: 3, y: 3 }, { x: 3, y: 3 }, 85)).toBeNull();
    expect(distance({ x: 0, y: 0 }, { x: 3, y: 4 })).toBe(5);
  });
});
