import { z } from 'zod';

/**
 * public/models/manifest.json: what scripts/fetch-models.ts wrote and the app may load.
 * The same schema checks the file on both sides.
 */

const file = z.object({
  path: z.string(), // relative to /models/
  size: z.number().int().positive(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

const source = z.object({
  url: z.url(),
  licence: z.string(),
  attribution: z.string(),
});

export const modelManifest = z.object({
  birdnet: z.object({
    name: z.string(),
    version: z.string(),
    sampleRate: z.number().int().positive(),
    windowSeconds: z.number().positive(),
    input: z.string(),
    output: z.string(),
    model: file,
    labels: file,
    source,
  }),
  geo: z.object({
    name: z.string(),
    version: z.string(),
    input: z.string(),
    output: z.string(),
    model: file,
    index: file, // for each geomodel output, the BirdNET label index, or -1
    source,
  }),
  sample: z.object({ name: z.string(), file, source }),
});

export type ModelManifest = z.infer<typeof modelManifest>;
export type ModelFile = z.infer<typeof file>;

/** One BirdNET class, in model output order. */
export const birdnetLabels = z.array(
  z.object({ id: z.string(), sci: z.string(), en: z.string(), group: z.string() }),
);
export type BirdnetLabel = z.infer<typeof birdnetLabels>[number];

export const geoIndex = z.array(z.number().int().min(-1));
