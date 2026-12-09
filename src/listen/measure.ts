import type { MeasureConfig } from '../config/listen';

/**
 * What can be measured in a stretch of song: the frequency band it sits in, its phrases
 * (bursts of sound between quiet gaps) and whether they repeat at a steady beat. These are
 * Listen's clues, taken from the recording itself and never from a species description.
 *
 * Pure: runs in measure.worker.ts, and in Node for tests.
 */

export interface Span {
  startS: number;
  endS: number;
}

export interface Measurement {
  lowHz: number;
  highHz: number;
  phrases: Span[];
  /** Mean time between phrase starts, when they come at a steady beat */
  repeatEveryS: number | null;
}

/** In-place iterative radix-2 FFT; the length must be a power of two. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j] ?? 0, re[i] ?? 0];
      [im[i], im[j]] = [im[j] ?? 0, im[i] ?? 0];
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const angle = (-2 * Math.PI) / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < size / 2; k++) {
        const wr = Math.cos(angle * k);
        const wi = Math.sin(angle * k);
        const a = start + k;
        const b = a + size / 2;
        const br = re[b] ?? 0;
        const bi = im[b] ?? 0;
        const tr = br * wr - bi * wi;
        const ti = br * wi + bi * wr;
        re[b] = (re[a] ?? 0) - tr;
        im[b] = (im[a] ?? 0) - ti;
        re[a] = (re[a] ?? 0) + tr;
        im[a] = (im[a] ?? 0) + ti;
      }
    }
  }
}

function percentile(values: Float64Array, share: number): number {
  const sorted = values.toSorted();
  return sorted[Math.min(sorted.length - 1, Math.floor(share * sorted.length))] ?? 0;
}

/** Null when nothing in the clip stands out from its own background. */
export function measureSong(
  samples: Float32Array,
  sampleRate: number,
  cfg: MeasureConfig,
): Measurement | null {
  const { frame, hop } = cfg;
  const frames = samples.length < frame ? 0 : Math.floor((samples.length - frame) / hop) + 1;
  if (frames < 3) return null;
  const binHz = sampleRate / frame;
  const first = Math.max(1, Math.ceil(cfg.minHz / binHz));
  const last = Math.min(frame / 2 - 1, Math.floor(cfg.maxHz / binHz));
  const bins = last - first + 1;

  // Power per frame and bin, over the bird band only
  const power = new Float64Array(frames * bins);
  const re = new Float64Array(frame);
  const im = new Float64Array(frame);
  for (let f = 0; f < frames; f++) {
    for (let i = 0; i < frame; i++) {
      const hann = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (frame - 1));
      re[i] = (samples[f * hop + i] ?? 0) * hann;
      im[i] = 0;
    }
    fft(re, im);
    for (let b = 0; b < bins; b++) {
      const k = first + b;
      power[f * bins + b] = (re[k] ?? 0) ** 2 + (im[k] ?? 0) ** 2;
    }
  }

  // What stands above each bin's own background
  const column = new Float64Array(frames);
  const excess = new Float64Array(frames * bins);
  for (let b = 0; b < bins; b++) {
    for (let f = 0; f < frames; f++) column[f] = power[f * bins + b] ?? 0;
    const floor = percentile(column, cfg.noisePercentile) * cfg.noiseFactor;
    for (let f = 0; f < frames; f++)
      excess[f * bins + b] = Math.max(0, (power[f * bins + b] ?? 0) - floor);
  }

  // Loudness over time, lightly smoothed
  const raw = new Float64Array(frames);
  for (let f = 0; f < frames; f++) {
    let sum = 0;
    for (let b = 0; b < bins; b++) sum += excess[f * bins + b] ?? 0;
    raw[f] = sum;
  }
  const envelope = raw.map(
    (_, f) => ((raw[f - 1] ?? raw[f] ?? 0) + (raw[f] ?? 0) + (raw[f + 1] ?? raw[f] ?? 0)) / 3,
  );
  const peak = Math.max(...envelope);
  if (peak <= 0 || peak < cfg.minContrast * percentile(envelope, 0.5)) return null;

  const phrases = findPhrases(envelope, peak, sampleRate, cfg);
  if (phrases.length === 0) return null;

  // The band holding most of the phrases' energy
  const energy = new Float64Array(bins);
  for (const phrase of phrases) {
    for (let f = phrase.from; f <= phrase.to; f++)
      for (let b = 0; b < bins; b++) energy[b] = (energy[b] ?? 0) + (excess[f * bins + b] ?? 0);
  }
  const total = energy.reduce((a, b) => a + b, 0);
  const tail = ((1 - cfg.bandShare) / 2) * total;
  let low = 0;
  for (let acc = 0; low < bins - 1 && acc + (energy[low] ?? 0) <= tail; low++)
    acc += energy[low] ?? 0;
  let high = bins - 1;
  for (let acc = 0; high > low && acc + (energy[high] ?? 0) <= tail; high--)
    acc += energy[high] ?? 0;

  const spans = phrases.map(({ from, to }) => ({
    startS: (from * hop) / sampleRate,
    endS: (to * hop + frame) / sampleRate,
  }));
  return {
    lowHz: Math.round(((first + low - 0.5) * binHz) / 100) * 100,
    highHz: Math.round(((first + high + 0.5) * binHz) / 100) * 100,
    phrases: spans,
    repeatEveryS: steadyBeat(spans, cfg),
  };
}

/** Runs of frames above the onset level, with hysteresis; frame indices inclusive. */
function findPhrases(
  envelope: Float64Array,
  peak: number,
  sampleRate: number,
  cfg: MeasureConfig,
): { from: number; to: number }[] {
  const on = cfg.onShare * peak;
  const off = cfg.offShare * peak;
  const runs: { from: number; to: number }[] = [];
  let start = -1;
  envelope.forEach((level, f) => {
    if (start < 0 && level >= on) start = f;
    else if (start >= 0 && level < off) {
      runs.push({ from: start, to: f - 1 });
      start = -1;
    }
  });
  if (start >= 0) runs.push({ from: start, to: envelope.length - 1 });

  const framesPerS = sampleRate / cfg.hop;
  const merged: { from: number; to: number }[] = [];
  for (const run of runs) {
    const previous = merged.at(-1);
    if (previous && run.from - previous.to < cfg.minGapS * framesPerS) previous.to = run.to;
    else merged.push({ ...run });
  }
  return merged.filter((r) => r.to - r.from + 1 >= cfg.minPhraseS * framesPerS);
}

function steadyBeat(phrases: readonly Span[], cfg: MeasureConfig): number | null {
  if (phrases.length < cfg.minRepeats) return null;
  const gaps = phrases.slice(1).map((p, i) => p.startS - (phrases[i]?.startS ?? 0));
  const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
  const spread = Math.sqrt(gaps.reduce((a, g) => a + (g - mean) ** 2, 0) / gaps.length) / mean;
  return spread <= cfg.maxIntervalSpread ? Math.round(mean * 10) / 10 : null;
}
