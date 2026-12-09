import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { openNotebook, type NotebookDb } from './db';
import { confirmSpecies, saveFind, setNote, setPlaceName } from './finds';
import { fixtureFind } from './fixtures';

let db: NotebookDb;
const fresh = () => (db = openNotebook(`test-${crypto.randomUUID()}`));
afterEach(() => {
  db.close();
});

describe('finds', () => {
  it('saves a find with its clip, and both come back', async () => {
    fresh();
    const { observation, media } = fixtureFind();
    await saveFind(db, observation, [media]);
    expect(await db.observations.get(observation.id)).toEqual(observation);
    expect(await db.media.where('observationId').equals(observation.id).count()).toBe(1);
  });

  it('saves nothing when part of a find fails', async () => {
    fresh();
    const { observation, media } = fixtureFind();
    await expect(saveFind(db, observation, [media, media])).rejects.toThrow();
    expect(await db.observations.count()).toBe(0);
  });

  it('writes, trims and clears the margin note and the place name', async () => {
    fresh();
    const { observation, media } = fixtureFind();
    await saveFind(db, observation, [media]);
    await setNote(db, observation.id, '  a pair by the pond ');
    await setPlaceName(db, observation.id, 'Pole Mokotowskie');
    expect(await db.observations.get(observation.id)).toMatchObject({
      note: 'a pair by the pond',
      placeName: 'Pole Mokotowskie',
    });
    await setNote(db, observation.id, '   ');
    expect((await db.observations.get(observation.id))?.note).toBeNull();
  });

  it('says a species is new to the collection only the first time a find is confirmed as it', async () => {
    fresh();
    const first = fixtureFind('a');
    const second = fixtureFind('b');
    await saveFind(db, first.observation, [first.media]);
    await saveFind(db, second.observation, [second.media]);

    expect(await confirmSpecies(db, 'a', 'parus-major')).toEqual({ newToCollection: true });
    expect(await confirmSpecies(db, 'a', 'parus-major')).toEqual({ newToCollection: true });
    expect(await confirmSpecies(db, 'b', 'parus-major')).toEqual({ newToCollection: false });
    expect(await confirmSpecies(db, 'b', null)).toEqual({ newToCollection: false });
    expect((await db.observations.get('b'))?.confirmedTaxonId).toBeNull();
  });
});

describe('migration to version 2', () => {
  it('gives finds saved under version 1 an empty place name and keeps everything else', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const { observation } = fixtureFind();
    const v1Find: Partial<typeof observation> = { ...observation };
    delete v1Find.placeName;
    const v1 = new Dexie(name);
    v1.version(1).stores({
      observations: 'id, observedAt, kind, confirmedTaxonId',
      media: 'id, observationId',
    });
    await v1.table('observations').add(v1Find);
    v1.close();

    db = openNotebook(name);
    expect(await db.observations.get(observation.id)).toEqual({ ...observation, placeName: null });
  });
});
