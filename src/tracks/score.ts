import { CALIBRATION } from '../config/calibration.ts';
import { DECISION, PRIOR } from '../config/identify.ts';
import type { TracksConfig } from '../config/tracks';
import { calibrate } from '../identify/calibrate.ts';
import { identify, type EvidenceScore, type IdentifyResult } from '../identify/identify.ts';
import { placeAndSeason } from '../identify/prior.ts';
import type { Clue, Evidence, HelpHint } from '../identify/types';
import { packWeek } from '../identify/week.ts';
import {
  TRACK_QUESTIONS,
  type Species,
  type TrackAnswer,
  type TrackQuestion,
} from '../pack/schema.ts';
import type { Print, Span, TrackTable } from './schema';

/**
 * Tracks' scoring: a soft likelihood for each measured feature against each species'
 * cited print, through the shared scorer. Pure, so it is tested without a camera.
 */

export const SIZES = ['length', 'width', 'stride', 'straddle'] as const;
export type Size = (typeof SIZES)[number];

export interface Measurements {
  /** In mm; null when not measured, and always null without a scale */
  length: number | null;
  width: number | null;
  stride: number | null;
  straddle: number | null;
  toes: number | null;
}
export const NOTHING_MEASURED: Measurements = {
  length: null,
  width: null,
  stride: null,
  straddle: null,
  toes: null,
};

export type TrackAnswers = { [Q in TrackQuestion]?: TrackAnswer<Q> };

export type TrackAnswerId = {
  [Q in TrackQuestion]: `${Q}${Capitalize<TrackAnswer<Q>>}`;
}[TrackQuestion];
export function trackAnswerId(question: TrackQuestion, answer: TrackAnswer): TrackAnswerId {
  // A question and one of its answers always spell an answer id (tested over TRACK_KEY)
  return `${question}${answer.charAt(0).toUpperCase()}${answer.slice(1)}` as TrackAnswerId;
}

const observationId = (question: TrackQuestion) => `key-${question}`;

/** The measurements and answers as evidence kept with the find. */
export function trackEvidence(measured: Measurements, answers: TrackAnswers): Evidence[] {
  const sizes = SIZES.flatMap((name) => {
    const value = measured[name];
    return value === null
      ? []
      : [
          {
            id: name,
            type: 'measurement' as const,
            name,
            value: Math.round(value),
            unit: 'mm' as const,
            confirmedByUser: true,
          },
        ];
  });
  const toes =
    measured.toes === null
      ? []
      : [
          {
            id: 'toes',
            type: 'measurement' as const,
            name: 'toes',
            value: measured.toes,
            unit: 'count' as const,
            confirmedByUser: true,
          },
        ];
  const seen = TRACK_QUESTIONS.flatMap((question) => {
    const answer = answers[question];
    return answer === undefined
      ? []
      : [{ id: observationId(question), type: 'observation' as const, question, answer }];
  });
  return [...sizes, ...toes, ...seen];
}

type Fit = 'inside' | 'edge' | 'outside';

/**
 * Inside the span: 1. Within the tolerance past a bound: falling to the edge value.
 * Beyond it: unlikely, never impossible.
 */
export function spanFit(
  value: number,
  [min, max]: Span,
  cfg: TracksConfig,
): { fit: Fit; likelihood: number } {
  // A single figure ("around 5 cm") is a span of about that much either side
  if (min !== null && min === max)
    return spanFit(value, [min * (1 - cfg.about), max * (1 + cfg.about)], cfg);
  const past =
    min !== null && value < min
      ? (min - value) / min
      : max !== null && value > max
        ? (value - max) / max
        : 0;
  if (past === 0) return { fit: 'inside', likelihood: 1 };
  if (past <= cfg.edgeTolerance)
    return { fit: 'edge', likelihood: 1 - (1 - cfg.edgeLikelihood) * (past / cfg.edgeTolerance) };
  return { fit: 'outside', likelihood: cfg.outsideLikelihood };
}

/** How the user's answer to one question fits a print, as a likelihood; null if the print doesn't say */
function answerFit(
  print: Print,
  bird: boolean,
  question: TrackQuestion,
  answer: TrackAnswer,
  cfg: TracksConfig,
): number | null {
  switch (question) {
    // Whose foot it is comes from the pack's group, so every species states it
    case 'birdFoot':
      return (answer === 'yes') === bird ? 1 : cfg.misread;
    case 'claws': {
      if (!print.claws) return null;
      const seen = cfg.clawsSeen[print.claws];
      return answer === 'yes' ? seen : 1 - seen;
    }
    case 'xTest':
      if (!print.xTest) return null;
      return (print.xTest === 'fits') === (answer === 'yes') ? 1 : cfg.misread;
    case 'gait':
    case 'line': {
      const allowed: readonly string[] | undefined = print[question];
      if (!allowed) return null;
      return allowed.includes(answer) ? 1 : cfg.misread;
    }
  }
}

/**
 * How well this evidence fits one species' print: a likelihood, and a clue for each
 * feature its row speaks to. A feature no source states is an even chance, with no clue.
 */
export function printFit(
  print: Print,
  bird: boolean,
  measured: Measurements,
  answers: TrackAnswers,
  cfg: TracksConfig,
): { likelihood: number; clues: Clue[] } {
  let likelihood = 1;
  const clues: Clue[] = [];
  for (const name of SIZES) {
    const value = measured[name];
    const span = print[`${name}Mm`];
    if (value === null) continue;
    if (!span) {
      likelihood *= cfg.unstated;
      continue;
    }
    const fit = spanFit(value, span, cfg);
    likelihood *= fit.likelihood;
    clues.push({
      message: 'clue.trackSize',
      values: { measure: name, cm: Math.round(value) / 10, fit: fit.fit },
      evidence: { type: 'measurement', evidenceId: name },
    });
  }
  if (measured.toes !== null && !print.toes) likelihood *= cfg.unstated;
  if (measured.toes !== null && print.toes) {
    const fit = print.toes.usual.includes(measured.toes)
      ? 'usual'
      : print.toes.sometimes.includes(measured.toes)
        ? 'sometimes'
        : 'unlike';
    likelihood *= fit === 'usual' ? 1 : fit === 'sometimes' ? cfg.sometimesToes : cfg.misread;
    clues.push({
      message: 'clue.trackToes',
      values: { count: measured.toes, fit },
      evidence: { type: 'measurement', evidenceId: 'toes' },
    });
  }
  for (const question of TRACK_QUESTIONS) {
    const answer: TrackAnswer | undefined = answers[question];
    if (answer === undefined) continue;
    const fit = answerFit(print, bird, question, answer, cfg);
    if (fit === null) {
      likelihood *= cfg.unstated;
      continue;
    }
    likelihood *= fit;
    clues.push({
      message: fit >= 0.5 ? 'clue.trackFits' : 'clue.trackMisfits',
      values: { answer: trackAnswerId(question, answer) },
      evidence: { type: 'observation', evidenceId: observationId(question) },
    });
  }
  return { likelihood, clues };
}

export interface TracksInput {
  measured: Measurements;
  answers: TrackAnswers;
  /** Whether the user photographed the whole trail */
  trail: boolean;
  observedAt: string;
  timeZone: string;
}

/** Species Tracks may meet that the table has no cited row for yet */
export function uncovered(table: TrackTable, species: readonly Species[]): Species[] {
  const covered = new Set(table.prints.map((p) => p.taxonId));
  return species.filter((s) => s.findBy.includes('tracks') && !covered.has(s.id));
}

/**
 * The species the key can weigh, likeliest first: each print's fit times its place and
 * season. The order `identifyTracks` ranks them in, and what "fits so far" lists.
 */
export function rankPrints(
  input: Pick<TracksInput, 'measured' | 'answers' | 'observedAt' | 'timeZone'>,
  table: TrackTable,
  speciesById: (id: string) => Species | null,
  cfg: TracksConfig,
): { taxonId: string; likelihood: number; weight: number }[] {
  const week = packWeek(input.observedAt, input.timeZone);
  return table.prints
    .flatMap((print) => {
      const species = speciesById(print.taxonId);
      const prior = placeAndSeason(species, week, PRIOR);
      if (prior.status === 'ruledOut') return [];
      const bird = species?.group === 'bird';
      const { likelihood } = printFit(print, bird, input.measured, input.answers, cfg);
      return [{ taxonId: print.taxonId, likelihood, weight: likelihood * prior.weight }];
    })
    .sort((a, b) => b.weight - a.weight);
}

export function identifyTracks(
  input: TracksInput,
  table: TrackTable,
  species: readonly Species[],
  speciesById: (id: string) => Species | null,
  cfg: TracksConfig,
): IdentifyResult {
  const told = trackEvidence(input.measured, input.answers).length > 0;
  const scores: EvidenceScore[] = told
    ? table.prints.map((print) => ({
        taxonId: print.taxonId,
        score: cfg.baseScore,
        ...printFit(
          print,
          speciesById(print.taxonId)?.group === 'bird',
          input.measured,
          input.answers,
          cfg,
        ),
      }))
    : [];

  // A species the table can't weigh could still have made this print: its share is "something
  // else". The one thing known about it without a row is whether it is a bird.
  const week = packWeek(input.observedAt, input.timeZone);
  const said = input.answers.birdFoot;
  const unweighed = uncovered(table, species).reduce((total, s) => {
    const prior = placeAndSeason(s, week, PRIOR);
    const weight = prior.status === 'weighted' ? prior.weight : 0;
    const foot = said === undefined || (said === 'yes') === (s.group === 'bird') ? 1 : cfg.misread;
    return (
      total + calibrate(cfg.baseScore, CALIBRATION.tracks) * weight * cfg.uncoveredLikelihood * foot
    );
  }, 0);

  return identify(
    {
      scores,
      observedAt: input.observedAt,
      timeZone: input.timeZone,
      calibration: CALIBRATION.tracks,
      whatWouldHelp: whatWouldHelp(input, table, rankPrints(input, table, speciesById, cfg)),
    },
    speciesById,
    {
      prior: PRIOR,
      decision: { ...DECISION, somethingElseWeight: DECISION.somethingElseWeight + unweighed },
    },
  );
}

export type Feature =
  'scale' | 'birdFoot' | 'length' | 'width' | 'toes' | 'claws' | 'xTest' | 'trail';

/** Whether two prints say different things about a feature, so measuring it would tell them apart */
function differ(a: Print, b: Print, feature: Exclude<Feature, 'scale' | 'birdFoot'>): boolean {
  const apart = (x: Span | undefined, y: Span | undefined) =>
    !!x &&
    !!y &&
    ((x[1] !== null && y[0] !== null && x[1] < y[0]) ||
      (y[1] !== null && x[0] !== null && y[1] < x[0]));
  const disjoint = (x: readonly unknown[] | undefined, y: readonly unknown[] | undefined) =>
    !!x && !!y && !x.some((v) => y.includes(v));
  switch (feature) {
    case 'length':
      return apart(a.lengthMm, b.lengthMm);
    case 'width':
      return apart(a.widthMm, b.widthMm);
    case 'toes':
      return disjoint(a.toes?.usual, b.toes?.usual);
    case 'claws':
      return !!a.claws && !!b.claws && a.claws !== b.claws;
    case 'xTest':
      return !!a.xTest && !!b.xTest && a.xTest !== b.xTest;
    case 'trail':
      return (
        disjoint(a.gait, b.gait) ||
        disjoint(a.line, b.line) ||
        apart(a.strideMm, b.strideMm) ||
        apart(a.straddleMm, b.straddleMm)
      );
  }
}

/**
 * What to look at next: a scale when there is none, then the unmeasured feature that tells
 * the leading species apart best; the whole trail when nothing measurable would.
 */
export function whatWouldHelp(
  input: TracksInput,
  table: TrackTable,
  ranked: readonly { taxonId: string }[],
): HelpHint[] {
  const hint = (feature: Feature): HelpHint => ({ message: 'hint.track', values: { feature } });
  const hints: HelpHint[] = [];
  if (input.measured.length === null && input.measured.width === null) hints.push(hint('scale'));
  // Most birds have no row, so only this answer can move their share of "something else"
  if (input.answers.birdFoot === undefined) hints.push(hint('birdFoot'));

  const leading = ranked
    .slice(0, DECISION.maxCandidates)
    .flatMap((r) => table.prints.filter((p) => p.taxonId === r.taxonId));
  const open: Exclude<Feature, 'scale' | 'birdFoot'>[] = [
    ...(input.measured.length === null ? (['length'] as const) : []),
    ...(input.measured.width === null ? (['width'] as const) : []),
    ...(input.measured.toes === null ? (['toes'] as const) : []),
    ...(input.answers.claws === undefined ? (['claws'] as const) : []),
    ...(input.answers.xTest === undefined ? (['xTest'] as const) : []),
    ...(input.trail ? [] : (['trail'] as const)),
  ];
  const pairs = leading.flatMap((a, i) => leading.slice(i + 1).map((b) => [a, b] as const));
  const best = open
    .map((feature) => ({ feature, splits: pairs.filter(([a, b]) => differ(a, b, feature)).length }))
    .filter((f) => f.splits > 0)
    .sort((a, b) => b.splits - a.splits)[0];
  if (best && !hints.some((h) => h.values.feature === best.feature)) hints.push(hint(best.feature));
  if (!input.trail && best?.feature !== 'trail') hints.push(hint('trail'));
  return hints;
}
