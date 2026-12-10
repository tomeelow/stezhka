import type { Pack } from './schema';

/**
 * Stezhka never says whether anything is edible or poisonous, so no pack text may use
 * these words (English and Ukrainian stems).
 */
const EDIBILITY = /\b(edible|inedible|poison\w*|toxic\w*|eat(able|ing)?)\b|їстівн|отруй|токсичн/iu;

/** Everything wrong with a pack beyond its schema: each problem is one line. Empty is good. */
export function packProblems(pack: Pack): string[] {
  const problems: string[] = [];
  const sourceIds = new Set(pack.sources.map((s) => s.id));
  const sketchIds = new Set(pack.sketches.map((s) => s.id));
  const seen = new Set<string>();

  for (const sketch of pack.sketches) {
    if (!sourceIds.has(sketch.source)) problems.push(`sketch ${sketch.id}: unknown source`);
  }

  for (const s of pack.species) {
    const where = `${s.id} (${s.latin})`;
    if (seen.has(s.id)) problems.push(`${where}: duplicate id`);
    seen.add(s.id);
    if (s.id !== taxonId(s.latin)) problems.push(`${where}: id doesn't match the Latin name`);
    if (!sourceIds.has(s.nameRefs.en.source)) problems.push(`${where}: English name has no source`);
    if (!sourceIds.has(s.nameRefs.uk.source))
      problems.push(`${where}: Ukrainian name has no source`);
    if (!sourceIds.has(s.presenceSource)) problems.push(`${where}: presence has no source`);
    if (!sketchIds.has(s.sketch)) problems.push(`${where}: sketch has no licence`);
    if (s.presence.every((p) => p === 0)) problems.push(`${where}: never present`);
    // Unanswered questions say nothing, so a plant silent on these would tie with every
    // plant that fits them: each says what it is and what its leaves are like
    if (s.key && !s.key.form)
      problems.push(`${where}: the plant key doesn't say what kind of plant`);
    if (s.key && !s.key.leafShape)
      problems.push(`${where}: the plant key doesn't say what its leaves are like`);
    for (const text of textsOf(s)) {
      if (EDIBILITY.test(text)) problems.push(`${where}: mentions edibility: "${text}"`);
    }
  }
  return problems;
}

/** `Parus major` → `parus-major` */
export function taxonId(latin: string): string {
  return latin.toLowerCase().replace(/[^a-z]+/g, '-');
}

function textsOf(s: Pack['species'][number]): string[] {
  const texts = [s.names.en, s.names.uk];
  if (s.winter) texts.push(s.winter.bark.en, s.winter.bark.uk, s.winter.buds.en, s.winter.buds.uk);
  return texts;
}
