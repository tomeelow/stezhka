/** Pure helpers around BirdNET's inputs and outputs. No DOM, no model: tested in Node. */

/**
 * BirdNET's week of the year: four "weeks" per month, 1–48, the 4th taking the rest
 * of the month. Local date, because the season is where the observer stands.
 */
export function birdnetWeek(date: Date): number {
  return date.getMonth() * 4 + Math.min(3, Math.floor((date.getDate() - 1) / 7)) + 1;
}

export interface Scored {
  index: number;
  score: number;
}

/** The k highest scores at or above the threshold, best first. */
export function topScores(scores: ArrayLike<number>, k: number, threshold = 0): Scored[] {
  const kept: Scored[] = [];
  for (let index = 0; index < scores.length; index++) {
    const score = scores[index] ?? 0;
    if (score >= threshold) kept.push({ index, score });
  }
  return kept.sort((a, b) => b.score - a.score).slice(0, k);
}

/** Start offsets of whole windows of `size` samples, `hop` apart. */
export function windowStarts(length: number, size: number, hop: number): number[] {
  const starts: number[] = [];
  for (let start = 0; start + size <= length; start += hop) starts.push(start);
  return starts;
}
