import { TRACKS } from '../config/tracks';
import type { Evidence } from '../identify/types';
import type { Media, Observation } from '../notebook/observation';
import { PACK, speciesById } from '../pack/pack';
import { identifyTracks, trackEvidence, type Measurements, type TrackAnswers } from './score';
import { TRACK_TABLE, TRACKS_IDENTIFIER } from './table';

/** A new tracks find: the print and trail photos, the measurements and what the user saw. */
export function tracksFind(
  photos: { print: Blob | null; trail: Blob | null },
  measured: Measurements,
  answers: TrackAnswers,
  now: Date,
): { observation: Observation; media: Media[] } {
  const id = crypto.randomUUID();
  const observedAt = now.toISOString();
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const media: Media[] = [];
  const evidence: Evidence[] = [];
  for (const [part, blob] of [
    ['track', photos.print],
    ['trail', photos.trail],
  ] as const) {
    if (!blob) continue;
    const mediaId = `${id}-${part}`;
    media.push({ id: mediaId, observationId: id, blob });
    evidence.push({ id: part, type: 'photo', mediaId, part });
  }
  evidence.push(...trackEvidence(measured, answers));
  const { identification } = identifyTracks(
    {
      measured,
      answers,
      trail:
        photos.trail !== null ||
        answers.gait !== undefined ||
        measured.stride !== null ||
        measured.straddle !== null,
      observedAt,
      timeZone,
    },
    TRACK_TABLE,
    PACK.species,
    speciesById,
    TRACKS,
  );
  return {
    observation: {
      id,
      kind: 'track',
      observedAt,
      timeZone,
      place: null,
      placeName: null,
      evidence,
      identification,
      confirmedTaxonId: null,
      note: null,
      packVersion: PACK.version,
      identifierVersion: TRACKS_IDENTIFIER,
    },
    media,
  };
}
