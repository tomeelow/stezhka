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
