/**
 * Tuning for the identification core. These numbers decide when Stezhka answers and when it
 * says "I don't know": they move only when an evaluation result justifies it (see the
 * honesty table in docs/implementation_plan.md), never to make a demo look better.
 */

export interface PriorConfig {
  /** A week counts as out of season when the species' presence then is below this share of its best week */
  outOfSeasonRatio: number;
  /** The least weight the season gives: out of season is unlikely, never impossible */
  minSeasonWeight: number;
}

export interface DecisionConfig {
  /** Weight of everything the identifier didn't name, in the same units as the candidates' weights */
  somethingElseWeight: number;
  maxCandidates: number;
  /** Candidates below this fold into "something else" rather than showing as 1% or 2% */
  displayFloor: number;
  /** Below these, the answer is "I don't know" */
  minTopProbability: number;
  maxSomethingElse: number;
}

export const PRIOR: PriorConfig = {
  outOfSeasonRatio: 0.2,
  minSeasonWeight: 0.02,
};

/** Starting values, to be set from the first real evaluation in Phase 4 */
export const DECISION: DecisionConfig = {
  somethingElseWeight: 0.1,
  maxCandidates: 3,
  displayFloor: 0.05,
  minTopProbability: 0.4,
  maxSomethingElse: 0.5,
};
