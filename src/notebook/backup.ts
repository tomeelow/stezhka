import { z } from 'zod';
import type { NotebookDb } from './db';
import { observation, type Media } from './observation';

/**
 * The whole notebook as one JSON file: every find, with its clips and photos inline as
 * base64. It is the only backup, so import checks every record and never overwrites or
 * deletes what the notebook already holds.
 */

const FORMAT = 'stezhka-notebook';

const mediaEntry = z.object({
  id: z.string().min(1),
  observationId: z.string().min(1),
  type: z.string(),
  base64: z.string(),
});

export const backupFile = z.object({
  format: z.literal(FORMAT),
  version: z.literal(1),
  exportedAt: z.iso.datetime(),
  observations: z.array(observation),
  media: z.array(mediaEntry),
});
export type BackupFile = z.infer<typeof backupFile>;

export async function exportNotebook(db: NotebookDb, now = new Date()): Promise<Blob> {
  const [observations, media] = await Promise.all([
    db.observations.orderBy('observedAt').toArray(),
    db.media.toArray(),
  ]);
  const file: BackupFile = {
    format: FORMAT,
    version: 1,
    exportedAt: now.toISOString(),
    observations,
    media: await Promise.all(
      media.map(async ({ id, observationId, blob }) => ({
        id,
        observationId,
        type: blob.type,
        base64: toBase64(new Uint8Array(await blob.arrayBuffer())),
      })),
    ),
  };
  return new Blob([JSON.stringify(file)], { type: 'application/json' });
}

export function backupFileName(now = new Date()): string {
  return `stezhka-notebook-${now.toISOString().slice(0, 10)}.json`;
}

export type ImportResult =
  | { ok: true; added: number; kept: number }
  | { ok: false; reason: 'notJson' | 'notANotebook' | 'storageFailed' };

/** Adds the file's finds; a find the notebook already has (same id) is kept as it is. */
export async function importNotebook(db: NotebookDb, file: Blob): Promise<ImportResult> {
  let json: unknown;
  try {
    json = JSON.parse(await file.text());
  } catch {
    return { ok: false, reason: 'notJson' };
  }
  const parsed = backupFile.safeParse(json);
  if (!parsed.success) return { ok: false, reason: 'notANotebook' };

  const { observations, media } = parsed.data;
  try {
    return await addNew(db, observations, media);
  } catch {
    // Private browsing in Safari, for one, can't store media: the transaction rolls back
    return { ok: false, reason: 'storageFailed' };
  }
}

async function addNew(
  db: NotebookDb,
  observations: BackupFile['observations'],
  media: BackupFile['media'],
): Promise<ImportResult> {
  return db.transaction('rw', db.observations, db.media, async () => {
    const existing = new Set(
      await db.observations
        .where('id')
        .anyOf(observations.map((o) => o.id))
        .primaryKeys(),
    );
    const fresh = observations.filter((o) => !existing.has(o.id));
    const freshIds = new Set(fresh.map((o) => o.id));
    const freshMedia: Media[] = media
      .filter((m) => freshIds.has(m.observationId))
      .map(({ id, observationId, type, base64 }) => ({
        id,
        observationId,
        blob: new Blob([fromBase64(base64)], { type }),
      }));
    await db.observations.bulkAdd(fresh);
    await db.media.bulkPut(freshMedia);
    return { ok: true, added: fresh.length, kept: existing.size } as const;
  });
}

const CHUNK = 0x8000;

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

function fromBase64(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
