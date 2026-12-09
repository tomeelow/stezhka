import { describe, expect, it } from 'vitest';
import { parseCsv } from './csv.ts';

describe('parseCsv', () => {
  it('reads plain rows by header', () => {
    expect(parseCsv('a,b\n1,2\n3,4\n')).toEqual([
      { a: '1', b: '2' },
      { a: '3', b: '4' },
    ]);
  });

  it('keeps commas, quotes and newlines inside quoted fields', () => {
    expect(parseCsv('name,note\n"Tit, great","said ""hi""\nthen left"\r\nx,y')).toEqual([
      { name: 'Tit, great', note: 'said "hi"\nthen left' },
      { name: 'x', note: 'y' },
    ]);
  });

  it('fills missing trailing fields with empty strings', () => {
    expect(parseCsv('a,b,c\n1,2')).toEqual([{ a: '1', b: '2', c: '' }]);
  });
});
