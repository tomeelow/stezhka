import { describe, expect, it } from 'vitest';
import { formatDiaryDate, formatDiaryTime } from './dates';
import { pickLocale } from './locale';

describe('diary dates', () => {
  const morning = '2026-12-07T08:12:00Z';

  it('writes the date in each language', () => {
    expect(formatDiaryDate(morning, 'Europe/Warsaw', 'en')).toBe('7 December');
    expect(formatDiaryDate(morning, 'Europe/Warsaw', 'uk')).toBe('7 грудня');
  });

  it('writes local time where the find was made', () => {
    expect(formatDiaryTime(morning, 'Europe/Warsaw', 'en')).toBe('9:12');
    expect(formatDiaryTime(morning, 'Europe/Kyiv', 'uk')).toBe('10:12');
  });

  it('uses the capture time zone for the day, not UTC', () => {
    const lateEvening = '2026-12-07T23:30:00Z';
    expect(formatDiaryDate(lateEvening, 'UTC', 'en')).toBe('7 December');
    expect(formatDiaryDate(lateEvening, 'Europe/Warsaw', 'en')).toBe('8 December');
  });

  it('follows summer time', () => {
    expect(formatDiaryTime('2027-06-01T04:30:00Z', 'Europe/Warsaw', 'en')).toBe('6:30');
  });
});

describe('pickLocale', () => {
  it.each([
    [['uk-UA', 'en'], 'uk'],
    [['pl-PL', 'uk'], 'uk'],
    [['en-US'], 'en'],
    [['pl-PL', 'de'], 'en'],
    [[], 'en'],
  ] as const)('%j → %s', (preferred, expected) => {
    expect(pickLocale(preferred)).toBe(expected);
  });
});

describe('diary times', () => {
  it('use a 24-hour clock in both languages', () => {
    const afternoon = '2026-12-07T14:40:00Z';
    expect(formatDiaryTime(afternoon, 'Europe/Warsaw', 'en')).toBe('15:40');
    expect(formatDiaryTime(afternoon, 'Europe/Warsaw', 'uk')).toBe('15:40');
  });
});
