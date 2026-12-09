import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { packWeek } from './week';

describe('packWeek', () => {
  it.each([
    ['2027-01-01T12:00:00Z', 1],
    ['2027-01-07T12:00:00Z', 1],
    ['2027-01-08T12:00:00Z', 2],
    ['2027-01-22T12:00:00Z', 4],
    ['2027-01-31T12:00:00Z', 4],
    ['2027-02-01T12:00:00Z', 5],
    ['2026-12-09T12:00:00Z', 46],
    ['2026-12-31T12:00:00Z', 48],
  ])('%s in Warsaw is week %i', (instant, week) => {
    expect(packWeek(instant, 'Europe/Warsaw')).toBe(week);
  });

  it('uses the local calendar of the place, not UTC', () => {
    // 23:30 UTC on 31 January is already 1 February in Warsaw, still 31 January in New York
    expect(packWeek('2027-01-31T23:30:00Z', 'Europe/Warsaw')).toBe(5);
    expect(packWeek('2027-01-31T23:30:00Z', 'America/New_York')).toBe(4);
  });

  it('is always a week of the pack', () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date('2000-01-01'), max: new Date('2100-01-01'), noInvalidDate: true }),
        (d) => {
          const week = packWeek(d.toISOString(), 'Europe/Warsaw');
          return Number.isInteger(week) && week >= 1 && week <= 48;
        },
      ),
    );
  });
});
