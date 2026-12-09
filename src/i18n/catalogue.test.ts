import {
  isPluralElement,
  isSelectElement,
  isStructurallySame,
  isTagElement,
  parse,
  type MessageFormatElement,
} from '@formatjs/icu-messageformat-parser';
import { describe, expect, it } from 'vitest';
import { catalogues, intlTag, LOCALES } from './locale';
import { en, type MessageKey } from './messages/en';

const keys = Object.keys(en) as MessageKey[];

function pluralCategorySets(elements: MessageFormatElement[]): string[][] {
  return elements.flatMap((element) => {
    if (isPluralElement(element)) {
      const options = Object.entries(element.options);
      return [
        Object.keys(element.options).filter((key) => !key.startsWith('=')),
        ...options.flatMap(([, option]) => pluralCategorySets(option.value)),
      ];
    }
    if (isSelectElement(element)) {
      return Object.values(element.options).flatMap((option) => pluralCategorySets(option.value));
    }
    if (isTagElement(element)) return pluralCategorySets(element.children);
    return [];
  });
}

describe.each(LOCALES)('the %s catalogue', (locale) => {
  const catalogue = catalogues[locale];
  const categories = new Intl.PluralRules(intlTag[locale]).resolvedOptions().pluralCategories;

  it.each(keys)('%s parses and takes the same arguments as English', (key) => {
    const ast = parse(catalogue[key]);
    expect(isStructurallySame(parse(en[key]), ast).success).toBe(true);
  });

  it.each(keys)('%s covers every plural category of the language', (key) => {
    for (const options of pluralCategorySets(parse(catalogue[key]))) {
      expect(options.toSorted()).toEqual([...categories].toSorted());
    }
  });

  it('has no empty messages', () => {
    for (const key of keys) expect(catalogue[key].trim()).not.toBe('');
  });
});
