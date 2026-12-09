import type { NotebookDb } from './db';
import type { Observation, Pending } from './observation';

/** The queue of photos waiting for Pl@ntNet, and how an answer lands on its find. */

export async function enqueue(db: NotebookDb, observationId: string): Promise<void> {
  await db.pending.put({ observationId, status: 'waiting', tryAfter: 0 });
}

/** Entries that may be asked now, oldest first. */
export function due(db: NotebookDb, now: number): Promise<Pending[]> {
  return db.pending.where('tryAfter').belowOrEqual(now).toArray();
}

export async function setStatus(
  db: NotebookDb,
  observationId: string,
  status: Pending['status'],
  tryAfter = 0,
): Promise<void> {
  await db.pending.update(observationId, { status, tryAfter });
}

/** The identifier answered: the find takes its identification and leaves the queue, together. */
export async function resolve(
  db: NotebookDb,
  observationId: string,
  answer: Pick<Observation, 'identification' | 'identifierVersion'>,
): Promise<void> {
  await db.transaction('rw', db.observations, db.pending, async () => {
    await db.observations.update(observationId, answer);
    await db.pending.delete(observationId);
  });
}
