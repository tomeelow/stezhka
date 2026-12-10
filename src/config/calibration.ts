/**
 * Calibration per identifier, fitted by `pnpm eval --write <set>` on a held-out half of a
 * real evaluation set. `evalSet: null` means not fitted yet: temperature 1 passes the raw
 * scores through, and `pnpm eval` reports the identifier as uncalibrated.
 */
import type { Calibration } from '../identify/calibrate';

export const CALIBRATION = {
  listen: {
    method: 'temperature',
    temperature: 1.0943,
    evalSet: {
      name: 'listen-winter',
      sha256: '6a546127ad1627b3cfa6d131ab0792aafca47cd4fdae97443489790b1b3d649c',
    },
  },
  snap: { method: 'temperature', temperature: 1, evalSet: null },
  tracks: { method: 'temperature', temperature: 1, evalSet: null },
} as const satisfies Record<string, Calibration>;

export type IdentifierId = keyof typeof CALIBRATION;
