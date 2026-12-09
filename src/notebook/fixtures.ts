import type { Media, Observation } from './observation';

/** A heard great tit with a clip, as Listen will save one. For tests only. */
export function fixtureFind(id = 'find-1'): { observation: Observation; media: Media } {
  const mediaId = `${id}-clip`;
  return {
    observation: {
      id,
      kind: 'bird',
      observedAt: '2026-12-07T08:12:00.000Z',
      timeZone: 'Europe/Warsaw',
      place: { lat: 52.2129, lon: 20.9871, accuracyM: 12 },
      evidence: [{ id: `${id}-ev`, type: 'clip', mediaId, durationS: 9 }],
      identification: {
        status: 'candidates',
        candidates: [
          {
            taxonId: 'bird:Parus major',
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
