import { intlTag, type Locale } from './locale';

/**
 * Diary dates and times are shown in the time zone where the find was made, not where
 * the phone is now: the diary says what time it was *there*.
 */
export function formatDiaryDate(instant: string, timeZone: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlTag[locale], {
    day: 'numeric',
    month: 'long',
    timeZone,
  }).format(new Date(instant));
}

export function formatDiaryTime(instant: string, timeZone: string, locale: Locale): string {
  return new Intl.DateTimeFormat(intlTag[locale], {
    hour: 'numeric',
    hourCycle: 'h23',
    minute: '2-digit',
    timeZone,
  }).format(new Date(instant));
}
