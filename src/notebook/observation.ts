import { z } from 'zod';
import { evidence, identification } from '../identify/types';

/** One find: a page in the field journal. */
export const observation = z.object({
  id: z.string().min(1),
  /** Drives colour, icon and the collection filter */
  kind: z.enum(['bird', 'plant', 'track']),
  /** UTC ISO-8601 */
  observedAt: z.iso.datetime(),
  /** IANA zone at capture: the diary shows local time *there* */
  timeZone: z.string().min(1),
  /** Exact; coarsened before it leaves the device */
  place: z
    .object({
      lat: z.number().min(-90).max(90),
      lon: z.number().min(-180).max(180),
      accuracyM: z.number().nonnegative(),
    })
    .nullable(),
  /**
   * What the user calls the place ("the pond in Pole Mokotowskie"). Backups from before the
   * field existed read as null.
   */
  placeName: z.string().nullable().default(null),
  evidence: z.array(evidence),
  identification,
  /** What the user settled on, if anything */
  confirmedTaxonId: z.string().nullable(),
  /** The margin note, in the user's own words */
  note: z.string().nullable(),
  /** Hash of the species pack behind the prior */
  packVersion: z.string().min(1),
  /** e.g. "birdnet-3.0+cal-3" */
  identifierVersion: z.string().min(1),
});
export type Observation = z.infer<typeof observation>;

/** The bytes behind a clip or photo, kept with the find so it can be checked again. */
export interface Media {
  id: string;
  observationId: string;
  blob: Blob;
}

/** The species a find is filed under: the user's choice, else the likeliest candidate. */
export function leadingTaxonId(find: Observation): string | null {
  if (find.confirmedTaxonId !== null) return find.confirmedTaxonId;
  return find.identification.status === 'candidates'
    ? (find.identification.candidates[0]?.taxonId ?? null)
    : null;
}

/**
 * A photo waiting for an identifier that needs the network (Pl@ntNet). It lives on this
 * device only: a backup carries the find, with the answer it had when it was exported.
 */
export interface Pending {
  observationId: string;
  status: 'waiting' | 'asking' | 'offline' | 'noKey' | 'badKey' | 'forbidden' | 'quota' | 'server';
  /** Epoch ms: not asked again before this (after a quota or server error) */
  tryAfter: number;
}
