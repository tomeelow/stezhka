import { notebook } from './db';
import type { Media, Observation } from './observation';

export function recentFinds(): Promise<Observation[]> {
  return notebook.observations.orderBy('observedAt').reverse().limit(5).toArray();
}

export function findCount(): Promise<number> {
  return notebook.observations.count();
}

export function allFinds(): Promise<Observation[]> {
  return notebook.observations.orderBy('observedAt').reverse().toArray();
}

/** null when the notebook has no such find (undefined stays "still reading") */
export async function findById(id: string): Promise<Observation | null> {
  return (await notebook.observations.get(id)) ?? null;
}

export function mediaOf(observationId: string): Promise<Media[]> {
  return notebook.media.where('observationId').equals(observationId).toArray();
}
