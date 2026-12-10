import { z } from 'zod';
import { source, TRACK_KEY } from '../pack/schema';

/** A span in mm as the sources give it; null where a source sets no bound ("up to 6.5 cm") */
const span = z
  .tuple([z.number().positive().nullable(), z.number().positive().nullable()])
  .refine(([min, max]) => min !== null || max !== null, { error: 'A span needs a bound' })
  .refine(([min, max]) => min === null || max === null || min <= max, {
    error: 'The lower bound is above the upper',
  });
export type Span = z.infer<typeof span>;

const toeCount = z.number().int().min(1).max(5);

/**
 * One species' print. A feature it leaves out is one no source here states: the scorer
 * counts it as an even chance, and it gives no clue.
 */
export const print = z.object({
  taxonId: z.string().regex(/^[a-z]+(-[a-z]+)+$/),
  lengthMm: span.optional(),
  widthMm: span.optional(),
  /** From one print to the next of the same foot */
  strideMm: span.optional(),
  /** Across the trail, from the outer edge of the left prints to the outer edge of the right */
  straddleMm: span.optional(),
  /** Marks counted in one print: hooves count each half and each dewclaw */
  toes: z.object({ usual: z.array(toeCount).min(1), sometimes: z.array(toeCount) }).optional(),
  claws: z.enum(['show', 'may', 'rarely']).optional(),
  /** Whether an X fits between the toe pads and the heel pad without crossing them */
  xTest: z.enum(['fits', 'crosses']).optional(),
  gait: z.array(z.enum(TRACK_KEY.gait)).min(1).optional(),
  line: z.array(z.enum(TRACK_KEY.line)).min(1).optional(),
  note: z.string().optional(),
  /** What each source says, word for word: every row is cited */
  cite: z.array(z.object({ source: z.string(), says: z.string().min(1) })).min(1),
});
export type Print = z.infer<typeof print>;

export const trackTable = z
  .object({
    /** Bumped by hand with every change: finds record which edition scored them */
    edition: z.number().int().positive(),
    about: z.string(),
    sources: z.array(source).min(1),
    prints: z.array(print).min(1),
  })
  .refine(
    (t) => t.prints.every((p) => p.cite.every((c) => t.sources.some((s) => s.id === c.source))),
    {
      error: 'A citation names a source the table does not list',
    },
  )
  .refine((t) => new Set(t.prints.map((p) => p.taxonId)).size === t.prints.length, {
    error: 'A species has two rows',
  });
export type TrackTable = z.infer<typeof trackTable>;
