import 'fake-indexeddb/auto';
import { Dexie } from 'dexie';
import { afterEach, describe, expect, it } from 'vitest';
import { backupFile, backupFileName, exportNotebook, importNotebook } from './backup';
import { openNotebook, SCHEMA, type NotebookDb } from './db';
import { fixtureFind } from './fixtures';

const open: NotebookDb[] = [];
function fresh(): NotebookDb {
  const db = openNotebook(`test-${crypto.randomUUID()}`);
  open.push(db);
  return db;
}
afterEach(() => {
  for (const db of open.splice(0)) db.close();
});

async function withFind(id = 'find-1'): Promise<NotebookDb> {
  const db = fresh();
  const { observation, media } = fixtureFind(id);
  await db.observations.add(observation);
  await db.media.add(media);
  return db;
}

describe('export and import', () => {
  it('carries every find and its media into a fresh notebook', async () => {
    const source = await withFind();
    const file = await exportNotebook(source);

    const target = fresh();
    expect(await importNotebook(target, file)).toEqual({ ok: true, added: 1, kept: 0 });

    const { observation, media } = fixtureFind();
    expect(await target.observations.get(observation.id)).toEqual(observation);
    const clip = await target.media.get(media.id);
    expect(clip?.blob.type).toBe('audio/wav');
    expect(new Uint8Array(await (clip?.blob ?? new Blob()).arrayBuffer())).toEqual(
      new Uint8Array(await media.blob.arrayBuffer()),
    );
  });

  it('round-trips media larger than one base64 chunk', async () => {
    const source = fresh();
    const { observation } = fixtureFind();
    const bytes = Uint8Array.from({ length: 100_000 }, (_, i) => (i * 7919) % 256);
    await source.observations.add(observation);
    await source.media.add({ id: 'big', observationId: observation.id, blob: new Blob([bytes]) });

    const target = fresh();
    await importNotebook(target, await exportNotebook(source));
    const back = await target.media.get('big');
    expect(new Uint8Array(await (back?.blob ?? new Blob()).arrayBuffer())).toEqual(bytes);
  });

  it('keeps finds the notebook already has instead of overwriting them', async () => {
    const source = await withFind();
    const target = await withFind();
    await target.observations.update('find-1', { note: 'edited after the backup' });

    const result = await importNotebook(target, await exportNotebook(source));
    expect(result).toEqual({ ok: true, added: 0, kept: 1 });
    expect((await target.observations.get('find-1'))?.note).toBe('edited after the backup');
  });

  it('adds new finds beside existing ones', async () => {
    const source = await withFind('find-2');
    const target = await withFind('find-1');
    await importNotebook(target, await exportNotebook(source));
    expect(await target.observations.count()).toBe(2);
    expect(await target.media.count()).toBe(2);
  });

  it('refuses a file that is not JSON', async () => {
    const target = fresh();
    expect(await importNotebook(target, new Blob(['not json']))).toEqual({
      ok: false,
      reason: 'notJson',
    });
  });

  it('refuses a file whose records break the schema, and writes nothing', async () => {
    const source = await withFind();
    const file: unknown = JSON.parse(await (await exportNotebook(source)).text());
    const parsed = backupFile.parse(file);
    const first = parsed.observations[0];
    if (first?.identification.status !== 'candidates') throw new Error('fixture changed');
    const candidate = first.identification.candidates[0];
    if (!candidate) throw new Error('fixture changed');
    candidate.probability = 1.5;

    const target = fresh();
    const result = await importNotebook(target, new Blob([JSON.stringify(parsed)]));
    expect(result).toEqual({ ok: false, reason: 'notANotebook' });
    expect(await target.observations.count()).toBe(0);
  });

  it('refuses a candidate without clues: there is no bare label', async () => {
    const source = await withFind();
    const parsed = backupFile.parse(JSON.parse(await (await exportNotebook(source)).text()));
    const first = parsed.observations[0];
    if (first?.identification.status !== 'candidates') throw new Error('fixture changed');
    const candidate = first.identification.candidates[0];
    if (!candidate) throw new Error('fixture changed');
    candidate.clues = [];

    const result = await importNotebook(fresh(), new Blob([JSON.stringify(parsed)]));
    expect(result).toEqual({ ok: false, reason: 'notANotebook' });
  });

  it('names the file by date', () => {
    expect(backupFileName(new Date('2026-12-09T10:00:00Z'))).toBe(
      'stezhka-notebook-2026-12-09.json',
    );
  });
});

describe('export and import across a schema migration', () => {
  /** A find as version 1 stored it: before place names existed */
  function v1Find() {
    const { observation, media } = fixtureFind();
    const old: Partial<typeof observation> = { ...observation };
    delete old.placeName;
    return { old, observation: { ...observation, placeName: null }, media };
  }

  it('carries a notebook saved under version 1 whole, once upgraded, into a fresh one', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const { old, observation, media } = v1Find();
    const first = SCHEMA[0];
    if (!first) throw new Error('no schema');
    const v1 = new Dexie(name);
    v1.version(first.version).stores(first.stores);
    await v1.table('observations').add(old);
    await v1.table('media').add(media);
    v1.close();

    const upgraded = openNotebook(name);
    open.push(upgraded);
    const target = fresh();
    expect(await importNotebook(target, await exportNotebook(upgraded))).toEqual({
      ok: true,
      added: 1,
      kept: 0,
    });
    expect(await target.observations.get(observation.id)).toEqual(observation);
    const clip = await target.media.get(media.id);
    expect(new Uint8Array(await (clip?.blob ?? new Blob()).arrayBuffer())).toEqual(
      new Uint8Array(await media.blob.arrayBuffer()),
    );
  });

  it('imports a backup written before place names existed, the finds getting none', async () => {
    const { old, observation } = v1Find();
    const file = backupFile.parse(
      JSON.parse(await (await exportNotebook(await withFind())).text()),
    );
    const written = new Blob([JSON.stringify({ ...file, observations: [old] })]);

    const target = fresh();
    expect(await importNotebook(target, written)).toEqual({ ok: true, added: 1, kept: 0 });
    expect(await target.observations.get(observation.id)).toEqual(observation);
  });
});

describe('import when storage fails', () => {
  it('reports it and leaves the notebook as it was', async () => {
    const source = await withFind();
    const target = fresh();
    target.media.hook('creating', () => {
      throw new Error('private browsing');
    });
    expect(await importNotebook(target, await exportNotebook(source))).toEqual({
      ok: false,
      reason: 'storageFailed',
    });
    expect(await target.observations.count()).toBe(0);
  });
});
