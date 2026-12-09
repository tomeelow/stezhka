import { notebook } from './db';
import type { Observation } from './observation';

export function recentFinds(): Promise<Observation[]> {
  return notebook.observations.orderBy('observedAt').reverse().limit(5).toArray();
}

export function findCount(): Promise<number> {
  return notebook.observations.count();
}
