import raw from '../../data/pack/pack.json';
import type { Locale } from '../i18n/locale';
import { pack as packSchema, type Sketch, type Species } from './schema';

/** The species pack, checked against its schema once at startup. */
export const PACK = packSchema.parse(raw);

const byId = new Map(PACK.species.map((s) => [s.id, s]));

export function speciesById(id: string): Species | null {
  return byId.get(id) ?? null;
}

export function speciesName(species: Species, locale: Locale): string {
  return species.names[locale];
}

const sketchUrls = import.meta.glob<string>('../../data/pack/sketches/*.svg', {
  query: '?url',
  import: 'default',
  eager: true,
});

export function sketchUrl(sketch: Sketch): string {
  return sketchUrls[`../../data/pack/sketches/${sketch}.svg`] ?? '';
}
