import { z } from 'zod';
import { CALIBRATION } from '../../src/config/calibration.ts';

const identifier = z.enum(
  Object.keys(CALIBRATION) as [keyof typeof CALIBRATION, ...(keyof typeof CALIBRATION)[]],
);

/**
 * An evaluation set: what an identifier scored for each item, and what the item really was.
 * Real sets (xeno-canto clips, field photos) keep their media out of git; the scores and
 * truths are enough to evaluate the scorer.
 */
export const evalSet = z.object({
  name: z.string(),
  identifier,
  /** Made-up scores, to test the harness: calibration is never fitted on them */
  synthetic: z.boolean(),
  about: z.string(),
  /** Where real items came from, under what licence: one per recording or photo */
  sources: z
    .array(z.object({ id: z.string(), url: z.url(), licence: z.string(), attribution: z.string() }))
    .default([]),
  items: z
    .array(
      z.object({
        id: z.string(),
        /** The pack id of what it really was; null when it is none the identifier knows */
        truth: z.string().nullable(),
        observedAt: z.iso.datetime(),
        timeZone: z.string(),
        scores: z.array(z.object({ taxonId: z.string(), score: z.number().min(0).max(1) })),
      }),
    )
    .min(2),
});
export type EvalSet = z.infer<typeof evalSet>;
