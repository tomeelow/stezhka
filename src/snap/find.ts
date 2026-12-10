import { SNAP } from '../config/snap';
import type { Evidence } from '../identify/types';
import type { Media, Observation } from '../notebook/observation';
import { PACK, speciesById } from '../pack/pack';
import { identifySnap, keyEvidence, type Answers } from './key';
import { identifierVersion, PLANTS } from './queue-runner';

export type PhotoPart = 'bark' | 'bud' | 'leaf' | 'flower' | 'fruit';
const PHOTO_ID = 'photo';

/**
 * A new plant find: the photo (if any) and the key's answers as evidence, ranked by the
 * answers alone until Pl@ntNet has looked at the photo.
 */
export function snapFind(
  photo: { blob: Blob; part: PhotoPart } | null,
  answers: Answers,
  now: Date,
): { observation: Observation; media: Media[] } {
  const id = crypto.randomUUID();
  const mediaId = `${id}-photo`;
  const observedAt = now.toISOString();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const evidence: Evidence[] = [
    ...(photo ? [{ id: PHOTO_ID, type: 'photo' as const, mediaId, part: photo.part }] : []),
    ...keyEvidence(answers),
  ];
  const { identification } = identifySnap(
    { answers, photoEvidenceId: PHOTO_ID, plantnet: null, observedAt, timeZone },
    PLANTS,
    speciesById,
    SNAP,
  );
  return {
    observation: {
      id,
      kind: 'plant',
      observedAt,
      timeZone,
      place: null,
      placeName: null,
      evidence,
      identification,
      confirmedTaxonId: null,
      note: null,
      packVersion: PACK.version,
      identifierVersion: identifierVersion(null),
    },
    media: photo ? [{ id: mediaId, observationId: id, blob: photo.blob }] : [],
  };
}
