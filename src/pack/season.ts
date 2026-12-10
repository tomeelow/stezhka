import type { Species } from './schema';

/** Presence per calendar month (the best of its four pack weeks), January first */
export function monthlyPresence(species: Species): number[] {
  return Array.from({ length: 12 }, (_, month) =>
    Math.max(...species.presence.slice(month * 4, month * 4 + 4)),
  );
}

/** Months (0–11) when the species is around: at least this share of its best month */
export function monthsAround(species: Species, share = 0.5): number[] {
  const monthly = monthlyPresence(species);
  const best = Math.max(...monthly);
  return monthly.flatMap((p, month) => (best > 0 && p >= best * share ? [month] : []));
}

/** Mean presence over the given BirdNET weeks (1–48) */
export function seasonMean(presence: readonly number[], weeks: readonly number[]): number {
  return weeks.reduce((sum, week) => sum + (presence[week - 1] ?? 0), 0) / weeks.length;
}

/**
 * The best mean over `run` consecutive weeks of a season: how present a bird is at its
 * peak, so one that only arrives in May still counts in spring.
 */
export function bestRun(
  presence: readonly number[],
  weeks: readonly number[],
  run: number,
): number {
  return Math.max(
    ...weeks
      .slice(0, Math.max(1, weeks.length - run + 1))
      .map((_, start) => seasonMean(presence, weeks.slice(start, start + run))),
  );
}
