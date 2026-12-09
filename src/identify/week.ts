import { WEEKS } from '../pack/schema.ts';

/**
 * The pack's week (1–48: four a month, as BirdNET counts them) of an instant, on the local
 * calendar of the place it happened: a find at 00:30 on 1 February in Warsaw is February's.
 */
export function packWeek(instant: string, timeZone: string): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(new Date(instant));
  const part = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  const month = part('month');
  const day = part('day');
  if (!Number.isInteger(month) || !Number.isInteger(day))
    throw new Error(`Bad instant: ${instant}`);
  return Math.min((month - 1) * 4 + Math.min(Math.floor((day - 1) / 7), 3) + 1, WEEKS);
}
