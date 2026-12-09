import { z } from 'zod';

/**
 * Pl@ntNet's identification API (ADR-004). The user's own key lives in this device's
 * storage, typed in on the Snap page: it is never in the bundle and never in a backup.
 * Pl@ntNet answers a browser only from addresses allowed under "expose my API key".
 */

const KEY_STORAGE = 'stezhka.plantnetKey';
const REMAINING_STORAGE = 'stezhka.plantnetRemaining';
const ENDPOINT = 'https://my-api.plantnet.org/v2/identify/all';

export type Organ = 'bark' | 'leaf' | 'flower' | 'fruit' | 'auto';

export function plantnetKey(): string | null {
  const key = localStorage.getItem(KEY_STORAGE)?.trim() ?? '';
  return key === '' ? null : key;
}

export function setPlantnetKey(key: string | null): void {
  if (key === null || key.trim() === '') localStorage.removeItem(KEY_STORAGE);
  else localStorage.setItem(KEY_STORAGE, key.trim());
}

/** What Pl@ntNet last said about today's quota, if it has said anything */
export function remainingToday(): number | null {
  const value = Number(localStorage.getItem(REMAINING_STORAGE) ?? NaN);
  return Number.isFinite(value) ? value : null;
}

const response = z.object({
  results: z.array(
    z.object({
      score: z.number().min(0).max(1),
      species: z.object({ scientificNameWithoutAuthor: z.string() }),
    }),
  ),
  version: z.string().optional(),
  remainingIdentificationRequests: z.number().optional(),
});

export type PlantnetOutcome =
  | { status: 'ok'; results: { latin: string; score: number }[]; version: string }
  /** No signal: the photo waits in the queue */
  | { status: 'offline' }
  | { status: 'badKey' }
  /** This site's address isn't allowed for the key */
  | { status: 'forbidden' }
  | { status: 'quota' }
  | { status: 'server'; detail: string };

/** One photo of one organ. Pl@ntNet answers 404 when it sees no plant: no candidates. */
export async function askPlantnet(
  photo: Blob,
  organ: Organ,
  key: string,
): Promise<PlantnetOutcome> {
  const form = new FormData();
  form.append('images', photo, 'photo.jpg');
  form.append('organs', organ);
  const url = `${ENDPOINT}?api-key=${encodeURIComponent(key)}&include-related-images=false&nb-results=10`;
  let answer: Response;
  try {
    answer = await fetch(url, { method: 'POST', body: form });
  } catch {
    return { status: 'offline' };
  }
  if (answer.status === 404) return { status: 'ok', results: [], version: 'unknown' };
  if (answer.status === 401) return { status: 'badKey' };
  if (answer.status === 403) return { status: 'forbidden' };
  if (answer.status === 429) return { status: 'quota' };
  if (!answer.ok) return { status: 'server', detail: `HTTP ${String(answer.status)}` };

  const parsed = response.safeParse(await answer.json().catch(() => null));
  if (!parsed.success) return { status: 'server', detail: 'unexpected response' };
  const { results, version, remainingIdentificationRequests } = parsed.data;
  if (remainingIdentificationRequests !== undefined)
    localStorage.setItem(REMAINING_STORAGE, String(remainingIdentificationRequests));
  return {
    status: 'ok',
    results: results.map((r) => ({ latin: r.species.scientificNameWithoutAuthor, score: r.score })),
    version: version ?? 'unknown',
  };
}
