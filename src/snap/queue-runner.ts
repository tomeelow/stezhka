import { askPlantnet, plantnetKey, type Organ } from '../clients/plantnet';
import { CALIBRATION } from '../config/calibration';
import { SNAP } from '../config/snap';
import type { Calibration } from '../identify/calibrate';
import type { Evidence } from '../identify/types';
import { log } from '../log';
import { notebook, type NotebookDb } from '../notebook/db';
import type { Observation } from '../notebook/observation';
import { due, resolve, setStatus } from '../notebook/queue';
import { PACK, speciesById } from '../pack/pack';
import { identifySnap, type Answers } from './key';

const QUOTA_WAIT_MS = 60 * 60 * 1000;
const SERVER_WAIT_MS = 5 * 60 * 1000;
/** Every plant the key can rank: the species with a place in it */
export const PLANTS = PACK.species.filter((s) => s.key !== null);

/** Bud photos go as `auto`: Pl@ntNet has no organ for buds. */
export function organOf(part: Extract<Evidence, { type: 'photo' }>['part']): Organ {
  return part === 'bark' || part === 'leaf' || part === 'flower' || part === 'fruit'
    ? part
    : 'auto';
}

export function answersOf(find: Observation): Answers {
  const answers: Record<string, string> = {};
  for (const e of find.evidence) if (e.type === 'observation') answers[e.question] = e.answer;
  return answers;
}

export function identifierVersion(plantnetVersion: string | null): string {
  const snap: Calibration = CALIBRATION.snap;
  const calibration = snap.evalSet?.sha256.slice(0, 8) ?? 'uncalibrated';
  return plantnetVersion === null
    ? 'plant-key-2'
    : `plantnet-${plantnetVersion}+plant-key-2+cal-${calibration}`;
}

let running: Promise<void> | null = null;

/** Asks Pl@ntNet about every photo that is due, one at a time; one run at once. */
export function runQueue(db: NotebookDb = notebook): Promise<void> {
  running ??= drain(db).finally(() => {
    running = null;
  });
  return running;
}

async function drain(db: NotebookDb): Promise<void> {
  const key = plantnetKey();
  for (const entry of await due(db, Date.now())) {
    const id = entry.observationId;
    if (key === null) {
      await setStatus(db, id, 'noKey');
      continue;
    }
    const find = await db.observations.get(id);
    const photo = find?.evidence.find((e) => e.type === 'photo');
    const blob = photo && (await db.media.get(photo.mediaId))?.blob;
    if (!find || !photo || !blob) {
      await db.pending.delete(id); // nothing left to ask about
      continue;
    }

    await setStatus(db, id, 'asking');
    const started = performance.now();
    const outcome = await askPlantnet(blob, organOf(photo.part), key);
    log.info('Pl@ntNet', { status: outcome.status, ms: Math.round(performance.now() - started) });
    switch (outcome.status) {
      case 'ok': {
        const { identification } = identifySnap(
          {
            answers: answersOf(find),
            photoEvidenceId: photo.id,
            plantnet: outcome.results,
            observedAt: find.observedAt,
            timeZone: find.timeZone,
          },
          PLANTS,
          speciesById,
          SNAP,
        );
        await resolve(db, id, {
          identification,
          identifierVersion: identifierVersion(outcome.version),
        });
        break;
      }
      case 'server':
        await setStatus(db, id, 'server', Date.now() + SERVER_WAIT_MS);
        break;
      case 'quota':
        await setStatus(db, id, 'quota', Date.now() + QUOTA_WAIT_MS);
        return;
      default:
        // Offline, or the key or site refused: every other photo would fail the same way
        await setStatus(db, id, outcome.status);
        return;
    }
  }
}

/** Runs the queue now, and again whenever the phone comes back online. */
export function watchQueue(): () => void {
  const run = () => void runQueue();
  run();
  window.addEventListener('online', run);
  return () => {
    window.removeEventListener('online', run);
  };
}
