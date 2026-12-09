import { createIntl } from 'react-intl';
import { describe, expect, it } from 'vitest';
import { catalogues, intlTag } from './locale';

const uk = createIntl({ locale: intlTag.uk, messages: catalogues.uk });
const en = createIntl({ locale: intlTag.en, messages: catalogues.en });
const species = (intl: typeof uk, count: number) =>
  intl.formatMessage({ id: 'count.species' }, { count });

describe('Ukrainian plurals', () => {
  it.each([
    [1, '1 вид'],
    [21, '21 вид'],
    [101, '101 вид'],
    [2, '2 види'],
    [3, '3 види'],
    [4, '4 види'],
    [22, '22 види'],
    [0, '0 видів'],
    [5, '5 видів'],
    [11, '11 видів'],
    [12, '12 видів'],
    [14, '14 видів'],
    [111, '111 видів'],
    [140, '140 видів'],
  ])('%i → %s', (count, expected) => {
    expect(species(uk, count)).toBe(expected);
  });

  it('uses "other" for fractions', () => {
    expect(species(uk, 1.5)).toBe('1,5 виду');
  });

  it('counts finds around Warsaw', () => {
    expect(uk.formatMessage({ id: 'home.collectionCount' }, { count: 23 })).toBe(
      'Знайдено 23 види довкола Варшави',
    );
  });
});

describe('English plurals', () => {
  it.each([
    [1, '1 find'],
    [2, '2 finds'],
    [0, '0 finds'],
  ])('%i → %s', (count, expected) => {
    expect(en.formatMessage({ id: 'count.finds' }, { count })).toBe(expected);
  });
});
