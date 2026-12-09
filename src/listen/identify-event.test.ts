import { describe, expect, test } from 'vitest';
import { testSpecies } from '../identify/test-species';
import { identification } from '../identify/types';
import { identifyEvent, type EventEvidence } from './identify-event';

const LABELS = [
  { sci: 'Parus major' },
  { sci: 'Cyanistes caeruleus' },
  { sci: 'Poecile atricapillus' },
];
const PACK = new Map(['parus-major', 'cyanistes-caeruleus'].map((id) => [id, testSpecies(id)]));
const lookup = (id: string) => PACK.get(id) ?? null;
const WHEN = { observedAt: '2026-12-09T09:00:00.000Z', timeZone: 'Europe/Warsaw' };
const CLIP = { evidenceId: 'clip-1', startS: 9 };

const event: EventEvidence = {
  startS: 10,
  endS: 16,
  heard: [
    { label: 0, score: 0.95, matched: 3, best: { startS: 11.5, endS: 14.5 } },
    { label: 2, score: 0.6, matched: 1, best: { startS: 10, endS: 13 } },
    { label: 1, score: 0.1, matched: 0, best: { startS: 13, endS: 16 } },
  ],
  measurement: {
    lowHz: 3200,
    highHz: 6800,
    phrases: [
      { startS: 0.5, endS: 0.8 },
      { startS: 1.0, endS: 1.3 },
      { startS: 1.5, endS: 1.8 },
    ],
    repeatEveryS: 0.5,
  },
};

describe('identifyEvent', () => {
  const { identification: result, ruledOut } = identifyEvent(event, CLIP, LABELS, WHEN, lookup);

  test('gives a valid identification, leading with the best match', () => {
    expect(identification.safeParse(result).success).toBe(true);
    expect(result.status === 'candidates' && result.candidates[0]?.taxonId).toBe('parus-major');
  });

  test('rules out what does not live in the region, and says so', () => {
    expect(ruledOut).toEqual([{ taxonId: 'poecile-atricapillus', reason: 'region' }]);
  });

  test('every clue but the prior points into the clip, in clip time', () => {
    if (result.status !== 'candidates') throw new Error('expected candidates');
    const clues = result.candidates.flatMap((c) => c.clues);
    for (const clue of clues) {
      if (clue.evidence.type === 'prior') continue;
      expect(clue.evidence).toMatchObject({ type: 'clipSpan', evidenceId: 'clip-1' });
    }
    const leading = result.candidates[0]?.clues.map((c) => [c.message, c.values, c.evidence]);
    expect(leading).toEqual([
      ['clue.seasonUsual', {}, { type: 'prior', reason: 'season' }],
      ['clue.bestMatch', {}, expect.objectContaining({ startS: 2.5, endS: 5.5 })],
      ['clue.matchedWindows', { count: 3 }, expect.objectContaining({ startS: 1, endS: 7 })],
      [
        'clue.songBand',
        { lowKhz: 3.2, highKhz: 6.8 },
        expect.objectContaining({ startS: 1.5, endS: 2.8, lowHz: 3200, highHz: 6800 }),
      ],
      ['clue.phrases', { count: 3, seconds: 1.3 }, expect.objectContaining({ startS: 1.5 })],
      ['clue.repeats', { seconds: 0.5 }, expect.objectContaining({ endS: 2.8 })],
    ]);
  });

  test('with nothing measurable and a faint match, it says what would help', () => {
    const faint = identifyEvent(
      {
        ...event,
        heard: [
          { label: 0, score: 0.3, matched: 1, best: { startS: 10, endS: 13 } },
          { label: 1, score: 0.3, matched: 1, best: { startS: 10, endS: 13 } },
        ],
        measurement: null,
      },
      CLIP,
      LABELS,
      WHEN,
      lookup,
    ).identification;
    expect(faint).toEqual({
      status: 'unknown',
      whatWouldHelp: [
        { message: 'hint.moreSong', values: {} },
        { message: 'hint.quieter', values: {} },
      ],
    });
  });
});
