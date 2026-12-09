import type { PriorConfig } from '../config/identify';
import type { Species } from '../pack/schema';
import type { Clue } from './types';

/** What the place-and-season prior makes of one species in one week */
export type PriorVerdict =
  { status: 'ruledOut'; reason: 'region' } | { status: 'weighted'; weight: number; clue: Clue };

/**
 * A species missing from the regional pack doesn't live here: it is ruled out, and the
 * caller can say so. A species out of season stays possible, only less likely, and its clue
 * says why.
 */
export function placeAndSeason(
  species: Species | null,
  week: number,
  cfg: PriorConfig,
): PriorVerdict {
  if (!species) return { status: 'ruledOut', reason: 'region' };
  const now = species.presence[week - 1] ?? 0;
  const best = Math.max(...species.presence);
  const inSeason = best > 0 && now / best >= cfg.outOfSeasonRatio;
  return {
    status: 'weighted',
    weight: Math.max(now, cfg.minSeasonWeight),
    clue: {
      message: inSeason ? 'clue.seasonUsual' : 'clue.seasonRare',
      values: {},
      evidence: { type: 'prior', reason: 'season' },
    },
  };
}
