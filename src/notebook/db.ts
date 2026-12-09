import { Dexie, type EntityTable, type Transaction } from 'dexie';
import type { Media, Observation, Pending } from './observation';

/**
 * The on-device schema, one entry per version. Migrations are forward-only: a version may
 * add stores and indexes and an `upgrade` that rewrites records, but never drops a store
 * (tested), so an upgrade can't lose a notebook.
 */
export const SCHEMA: readonly {
  version: number;
  stores: Record<string, string>;
  upgrade?: (tx: Transaction) => Promise<void>;
}[] = [
  {
    version: 1,
    stores: {
      observations: 'id, observedAt, kind, confirmedTaxonId',
      media: 'id, observationId',
    },
  },
  {
    version: 2,
    stores: {
      observations: 'id, observedAt, kind, confirmedTaxonId',
      media: 'id, observationId',
    },
    // Finds saved before place names existed get none
    upgrade: async (tx) => {
      await tx
        .table('observations')
        .toCollection()
        .modify((find: Record<string, unknown>) => {
          find.placeName ??= null;
        });
    },
  },
  {
    version: 3,
    stores: {
      observations: 'id, observedAt, kind, confirmedTaxonId',
      media: 'id, observationId',
      // Photos waiting for Pl@ntNet: a new store, so nothing existing changes
      pending: 'observationId, tryAfter',
    },
  },
];

export type NotebookDb = Dexie & {
  observations: EntityTable<Observation, 'id'>;
  media: EntityTable<Media, 'id'>;
  pending: EntityTable<Pending, 'observationId'>;
};

export function openNotebook(name = 'stezhka-notebook'): NotebookDb {
  const db = new Dexie(name);
  for (const { version, stores, upgrade } of SCHEMA) {
    const declared = db.version(version).stores(stores);
    if (upgrade) declared.upgrade(upgrade);
  }
  // Dexie adds the tables at runtime from the schema above
  return db as NotebookDb;
}

export const notebook = openNotebook();
