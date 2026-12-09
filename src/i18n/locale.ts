import { en, type Catalogue } from './messages/en';
import { uk } from './messages/uk';

export const LOCALES = ['en', 'uk'] as const;
export type Locale = (typeof LOCALES)[number];

export const catalogues: Record<Locale, Catalogue> = { en, uk };

/**
 * The tag handed to Intl. British English writes "7 December" and a 24-hour clock,
 * which is how a diary kept in Poland reads.
 */
export const intlTag: Record<Locale, string> = { en: 'en-GB', uk: 'uk' };

function isLocale(value: string): value is Locale {
  return (LOCALES as readonly string[]).includes(value);
}

/** The first of the browser's languages we speak, else English. */
export function pickLocale(preferred: readonly string[]): Locale {
  for (const tag of preferred) {
    const language = tag.toLowerCase().split('-')[0] ?? '';
    if (isLocale(language)) return language;
  }
  return 'en';
}

const STORAGE_KEY = 'stezhka.locale';

export function loadLocale(): Locale {
  const saved = localStorage.getItem(STORAGE_KEY);
  return saved !== null && isLocale(saved) ? saved : pickLocale(navigator.languages);
}

export function saveLocale(locale: Locale): void {
  localStorage.setItem(STORAGE_KEY, locale);
}
