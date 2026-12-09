import type { DecisionConfig } from '../config/identify';
import type { Candidate, Clue, HelpHint, Identification } from './types';

/** A species after evidence and prior: its unnormalised weight and every clue behind it */
export interface Scored {
  taxonId: string;
  weight: number;
  /** Never empty: the prior always contributes a clue */
  clues: [Clue, ...Clue[]];
}

const sum = (values: readonly number[]) => values.reduce((total, v) => total + v, 0);

/**
 * Normalises the weights over the candidates plus "something else", keeps the strongest few,
 * folds the faint ones into "something else", and answers "I don't know" below the
 * configured thresholds.
 */
export function decide(
  scored: readonly Scored[],
  whatWouldHelp: readonly HelpHint[],
  cfg: DecisionConfig,
): Identification {
  const unknown: Identification = { status: 'unknown', whatWouldHelp: [...whatWouldHelp] };
  const total = sum(scored.map((s) => s.weight)) + cfg.somethingElseWeight;
  if (!(total > 0)) return unknown;

  const candidates: Candidate[] = scored
    .map((s) => ({ taxonId: s.taxonId, probability: s.weight / total, clues: [...s.clues] }))
    .sort((a, b) => b.probability - a.probability)
    .slice(0, cfg.maxCandidates)
    .filter((c) => c.probability >= cfg.displayFloor);
  const somethingElse = Math.max(0, 1 - sum(candidates.map((c) => c.probability)));

  const top = candidates[0];
  if (!top || top.probability < cfg.minTopProbability || somethingElse > cfg.maxSomethingElse) {
    return unknown;
  }
  return { status: 'candidates', candidates, somethingElse };
}

/**
 * Whole percents for display, candidates first and "something else" last, summing to 100:
 * each share is rounded down and the leftover points go to the largest remainders.
 */
export function wholePercents(identification: Identification & { status: 'candidates' }): number[] {
  const exact = [
    ...identification.candidates.map((c) => c.probability),
    identification.somethingElse,
  ].map((p) => p * 100);
  const percents = exact.map(Math.floor);
  const order = exact
    .map((value, i) => ({ i, remainder: value - Math.floor(value) }))
    .sort((a, b) => b.remainder - a.remainder);
  for (let left = 100 - sum(percents), k = 0; left > 0; left--, k++) {
    const slot = order[k % order.length];
    if (slot) percents[slot.i] = (percents[slot.i] ?? 0) + 1;
  }
  return percents;
}
