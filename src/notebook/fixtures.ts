// Type-only imports: scripts/test-notebook.ts runs this file directly in Node
import type { BackupFile } from './backup';
import type { Media, Observation } from './observation';

/**
 * A heard great tit with a clip, as Listen will save one: for tests, and for the sample find
 * the type specimen page can add before any sense saves real ones.
 */
export function fixtureFind(id = 'find-1'): { observation: Observation; media: Media } {
  const mediaId = `${id}-clip`;
  return {
    observation: {
      id,
      kind: 'bird',
      observedAt: '2026-12-07T08:12:00.000Z',
      timeZone: 'Europe/Warsaw',
      place: { lat: 52.2129, lon: 20.9871, accuracyM: 12 },
      placeName: null,
      evidence: [{ id: `${id}-ev`, type: 'clip', mediaId, durationS: 9 }],
      identification: {
        status: 'candidates',
        candidates: [
          {
            taxonId: 'parus-major',
            probability: 0.86,
            clues: [
              {
                message: 'clue.songBand',
                values: { lowKhz: 3, highKhz: 7 },
                evidence: {
                  type: 'clipSpan',
                  evidenceId: `${id}-ev`,
                  startS: 1.5,
                  endS: 4.5,
                  lowHz: 3000,
                  highHz: 7000,
                },
              },
            ],
          },
        ],
        somethingElse: 0.14,
      },
      confirmedTaxonId: null,
      note: 'two birds answering each other near the pond',
      packVersion: 'fixture',
      identifierVersion: 'fixture',
    },
    media: {
      id: mediaId,
      observationId: id,
      blob: new Blob([new Uint8Array([82, 73, 70, 70, 0, 1, 2, 3, 255])], { type: 'audio/wav' }),
    },
  };
}

/** A backup file holding the fixture find, as the Backup page would save it. */
export async function fixtureBackupJson(): Promise<string> {
  const { observation, media } = fixtureFind();
  const bytes = new Uint8Array(await media.blob.arrayBuffer());
  const file: BackupFile = {
    format: 'stezhka-notebook',
    version: 1,
    exportedAt: '2026-12-09T10:00:00.000Z',
    observations: [observation],
    media: [
      {
        id: media.id,
        observationId: media.observationId,
        type: media.blob.type,
        base64: btoa(String.fromCharCode(...bytes)),
      },
    ],
  };
  return JSON.stringify(file);
}
