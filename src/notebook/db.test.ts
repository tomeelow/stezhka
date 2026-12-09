import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { openNotebook, SCHEMA } from './db';
import { fixtureFind } from './fixtures';

describe('notebook schema', () => {
  it('numbers its versions 1, 2, 3, … with no gaps', () => {
    expect(SCHEMA.map((entry) => entry.version)).toEqual(SCHEMA.map((_, i) => i + 1));
  });

  it('never drops a store: migrations are forward-only', () => {
    const seen = new Set<string>();
    for (const { stores } of SCHEMA) {
      for (const name of seen) expect(stores[name], `store ${name}`).toBeTruthy();
      for (const [name, spec] of Object.entries(stores)) {
        expect(spec, `store ${name}`).toBeTruthy();
        seen.add(name);
      }
    }
  });
});

describe('notebook', () => {
  it('keeps a find and its clip after the app closes', async () => {
    const name = `test-${crypto.randomUUID()}`;
    const { observation, media } = fixtureFind();
    const first = openNotebook(name);
    await first.observations.add(observation);
    await first.media.add(media);
    first.close();

    const again = openNotebook(name);
    expect(await again.observations.get(observation.id)).toEqual(observation);
    const clip = await again.media.get(media.id);
    expect(clip?.blob.size).toBe(media.blob.size);
    expect(await again.media.where('observationId').equals(observation.id).count()).toBe(1);
    again.close();
  });
});
