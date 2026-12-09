import type { NotebookDb } from './db';
import type { Media, Observation } from './observation';

/** Saves a find with its clips and photos, all or nothing. */
export async function saveFind(
  db: NotebookDb,
  find: Observation,
  media: readonly Media[],
): Promise<void> {
  await db.transaction('rw', db.observations, db.media, async () => {
    await db.observations.add(find);
    await db.media.bulkAdd([...media]);
  });
}

/** Blank text clears the field */
const tidy = (text: string) => (text.trim() === '' ? null : text.trim());

export async function setNote(db: NotebookDb, id: string, note: string): Promise<void> {
  await db.observations.update(id, { note: tidy(note) });
}

export async function setPlaceName(db: NotebookDb, id: string, name: string): Promise<void> {
  await db.observations.update(id, { placeName: tidy(name) });
}

/**
 * Settles what a find was (or unsettles it, with null). Says whether the species is new to
 * the collection: the species of every confirmed find.
 */
export async function confirmSpecies(
  db: NotebookDb,
  id: string,
  taxonId: string | null,
): Promise<{ newToCollection: boolean }> {
  return db.transaction('rw', db.observations, async () => {
    const before =
      taxonId === null
        ? 1
        : await db.observations
            .where('confirmedTaxonId')
            .equals(taxonId)
            .filter((find) => find.id !== id)
            .count();
    await db.observations.update(id, { confirmedTaxonId: taxonId });
    return { newToCollection: before === 0 };
  });
}
