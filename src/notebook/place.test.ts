import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { DIARY_GRID_DEG } from '../config/place';
import { coarsePlace } from './place';

describe('coarsePlace', () => {
  it('writes a Warsaw find as the centre of its grid cell', () => {
    expect(coarsePlace({ lat: 52.2129, lon: 20.9871 })).toEqual({ lat: 52.25, lon: 20.95 });
  });

  it('never moves a place by more than half a cell, and gives one answer for the whole cell', () => {
    const lat = fc.double({ min: -89.9, max: 89.9, noNaN: true });
    const lon = fc.double({ min: -179.9, max: 179.9, noNaN: true });
    fc.assert(
      fc.property(lat, lon, (a, b) => {
        const coarse = coarsePlace({ lat: a, lon: b });
        const half = DIARY_GRID_DEG / 2 + 1e-6;
        const again = coarsePlace(coarse);
        return (
          Math.abs(coarse.lat - a) <= half &&
          Math.abs(coarse.lon - b) <= half &&
          again.lat === coarse.lat &&
          again.lon === coarse.lon
        );
      }),
    );
  });
});
