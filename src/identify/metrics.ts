import type { Identification } from './types';

/** One evaluated item: the true species (null when it isn't one the identifier knows) */
export interface Outcome {
  truth: string | null;
  identification: Identification;
}

export interface Bin {
  /** Bin bounds on the top candidate's probability */
  from: number;
  to: number;
  count: number;
  meanConfidence: number;
  accuracy: number;
}

export interface Report {
  items: number;
  /** Share of items whose top candidate is right, counting "I don't know" as wrong */
  top1: number;
  top3: number;
  /** Share of items answered with candidates rather than "I don't know" */
  answered: number;
  /** Share right among the answered ones; null when none were */
  accuracyWhenAnswering: number | null;
  /** Expected calibration error of the top candidate's probability, over answered items */
  calibrationError: number | null;
  reliability: Bin[];
}

const BINS = 10;

export function report(outcomes: readonly Outcome[]): Report {
  const n = outcomes.length;
  const answered = outcomes.flatMap((o) =>
    o.identification.status === 'candidates' ? [{ truth: o.truth, id: o.identification }] : [],
  );
  const rank = (truth: string | null, id: Identification & { status: 'candidates' }) =>
    truth === null ? -1 : id.candidates.findIndex((c) => c.taxonId === truth);

  const top1 = answered.filter((a) => rank(a.truth, a.id) === 0).length;
  const top3 = answered.filter((a) => {
    const r = rank(a.truth, a.id);
    return r >= 0 && r < 3;
  }).length;

  const bins: Bin[] = Array.from({ length: BINS }, (_, i) => ({
    from: i / BINS,
    to: (i + 1) / BINS,
    count: 0,
    meanConfidence: 0,
    accuracy: 0,
  }));
  for (const a of answered) {
    const confidence = a.id.candidates[0]?.probability ?? 0;
    const bin = bins[Math.min(Math.floor(confidence * BINS), BINS - 1)];
    if (!bin) continue;
    bin.count++;
    bin.meanConfidence += confidence;
    bin.accuracy += rank(a.truth, a.id) === 0 ? 1 : 0;
  }
  let error = 0;
  for (const bin of bins) {
    if (bin.count === 0) continue;
    bin.meanConfidence /= bin.count;
    bin.accuracy /= bin.count;
    error +=
      (bin.count / Math.max(answered.length, 1)) * Math.abs(bin.accuracy - bin.meanConfidence);
  }

  return {
    items: n,
    top1: n === 0 ? 0 : top1 / n,
    top3: n === 0 ? 0 : top3 / n,
    answered: n === 0 ? 0 : answered.length / n,
    accuracyWhenAnswering: answered.length === 0 ? null : top1 / answered.length,
    calibrationError: answered.length === 0 ? null : error,
    reliability: bins,
  };
}
