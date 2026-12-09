import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { openNotebook, type NotebookDb } from './db';
import { saveFind } from './finds';
import { fixtureFind } from './fixtures';
import { due, enqueue, resolve, setStatus } from './queue';

let db: NotebookDb;
afterEach(() => {
  db.close();
});

describe('the Pl@ntNet queue', () => {
  it('holds a photo until it is due, then lands the answer on its find', async () => {
    db = openNotebook(`test-${crypto.randomUUID()}`);
    const { observation, media } = fixtureFind();
    await saveFind(db, observation, [media]);
    await enqueue(db, observation.id);
    expect(await due(db, Date.now())).toEqual([
      { observationId: observation.id, status: 'waiting', tryAfter: 0 },
    ]);

    await setStatus(db, observation.id, 'quota', 5000);
    expect(await due(db, 4999)).toEqual([]);
    expect(await due(db, 5000)).toHaveLength(1);

    const identification = { status: 'unknown' as const, whatWouldHelp: [] };
    await resolve(db, observation.id, { identification, identifierVersion: 'plantnet-test' });
    expect(await db.pending.count()).toBe(0);
    expect(await db.observations.get(observation.id)).toEqual({
      ...observation,
      identification,
      identifierVersion: 'plantnet-test',
    });
  });
});

describe('migration to version 3', () => {
  it('adds the queue and keeps every find and clip of a version 2 notebook', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const { observation, media } = fixtureFind();
    const v2 = new Dexie(name);
    v2.version(2).stores({
      observations: 'id, observedAt, kind, confirmedTaxonId',
      media: 'id, observationId',
    });
    await v2.table('observations').add(observation);
    await v2.table('media').add(media);
    v2.close();

    db = openNotebook(name);
    expect(await db.observations.get(observation.id)).toEqual(observation);
    expect((await db.media.get(media.id))?.blob.size).toBe(media.blob.size);
    expect(await db.pending.count()).toBe(0);
  });
});
