import { z } from 'zod';
import { en, type MessageKey } from '../i18n/messages/en';
import {
  ALL_KEYS,
  KEY_QUESTIONS,
  TRACK_QUESTIONS,
  type KeyQuestion,
  type TrackQuestion,
} from '../pack/schema';

type Question = KeyQuestion | TrackQuestion;

/**
 * The canonical record of an identification, as the plan specifies it. Each type is a zod
 * schema first, because the notebook import checks every record it reads with these.
 */

const messageKey = z.enum(Object.keys(en) as [MessageKey, ...MessageKey[]]);
const messageValues = z.record(z.string(), z.union([z.string(), z.number()]));

/** Something gathered for this find: a clip, a photo, or a measurement taken from one. */
export const evidence = z.discriminatedUnion('type', [
  z.object({
    id: z.string(),
    type: z.literal('clip'),
    mediaId: z.string(),
    durationS: z.number().positive(),
  }),
  z.object({
    id: z.string(),
    type: z.literal('photo'),
    mediaId: z.string(),
    part: z.enum(['bark', 'bud', 'leaf', 'flower', 'fruit', 'track', 'trail', 'other']),
  }),
  z.object({
    id: z.string(),
    type: z.literal('measurement'),
    name: z.string(),
    value: z.number(),
    unit: z.enum(['mm', 'count']),
    /** A measurement the user checked (a toe count they confirmed), not only a model's */
    confirmedByUser: z.boolean(),
  }),
  /** What the user saw and answered in a key ("buds in opposite pairs", "claw marks") */
  z
    .object({
      id: z.string(),
      type: z.literal('observation'),
      question: z.enum([...KEY_QUESTIONS, ...TRACK_QUESTIONS] as [Question, ...Question[]]),
      answer: z.string(),
    })
    .refine((o) => ALL_KEYS[o.question].includes(o.answer), {
      error: 'Not an answer to that question',
    }),
]);
export type Evidence = z.infer<typeof evidence>;

/** What a clue points at: a part of this evidence, or the place-and-season prior. */
export const evidenceRef = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('clipSpan'),
    evidenceId: z.string(),
    startS: z.number().nonnegative(),
    endS: z.number().nonnegative(),
    lowHz: z.number().nonnegative().nullable(),
    highHz: z.number().nonnegative().nullable(),
  }),
  z.object({ type: z.literal('photo'), evidenceId: z.string() }),
  z.object({ type: z.literal('measurement'), evidenceId: z.string() }),
  z.object({ type: z.literal('observation'), evidenceId: z.string() }),
  z.object({ type: z.literal('prior'), reason: z.enum(['region', 'season']) }),
]);
export type EvidenceRef = z.infer<typeof evidenceRef>;

export const clue = z.object({
  message: messageKey,
  values: messageValues,
  evidence: evidenceRef,
});
export type Clue = z.infer<typeof clue>;

export const candidate = z.object({
  taxonId: z.string(),
  probability: z.number().min(0).max(1),
  clues: z.array(clue).min(1),
});
export type Candidate = z.infer<typeof candidate>;

export const helpHint = z.object({ message: messageKey, values: messageValues });
export type HelpHint = z.infer<typeof helpHint>;

/** Exactly two shapes: calibrated candidates, or "I don't know" with what would help. */
export const identification = z.discriminatedUnion('status', [
  z.object({
    status: z.literal('candidates'),
    candidates: z.array(candidate).min(1),
    somethingElse: z.number().min(0).max(1),
  }),
  z.object({ status: z.literal('unknown'), whatWouldHelp: z.array(helpHint) }),
]);
export type Identification = z.infer<typeof identification>;
