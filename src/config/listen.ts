/**
 * Tuning for Listen: how the live recording is cut into windows and sound events, and how a
 * song is measured for its clues. The "I don't know" thresholds stay in ./identify.ts.
 */

export interface ListenConfig {
  /** BirdNET+ hears 3 s at a time; windows start this far apart, so they overlap */
  hopS: number;
  /** A window holds birdsong when some bird's raw score reaches this */
  detectScore: number;
  /** Birds kept from each window, best first, as the event's candidates */
  candidatesPerWindow: number;
  /** Raw scores below this are noise, not candidates */
  candidateFloor: number;
  /** A long chorus is cut into events no longer than this */
  maxEventS: number;
  /**
   * Two birds in one event are one sound (one bird, read two ways) when one's windows lie
   * within the other's, or when they share at least this share of their windows together
   * (Jaccard). Otherwise each sang where the other didn't: two singers, two circles.
   */
  sameSoundOverlap: number;
  /** Silence kept either side of an event in its saved clip */
  clipPadS: number;
  /** A session stops by itself after this, so the recording fits in memory */
  maxSessionS: number;
}

export const LISTEN: ListenConfig = {
  hopS: 1.5,
  detectScore: 0.25,
  candidatesPerWindow: 5,
  candidateFloor: 0.02,
  maxEventS: 15,
  sameSoundOverlap: 0.5,
  clipPadS: 1,
  maxSessionS: 600,
};

export interface MeasureConfig {
  /** FFT frame and hop, in samples at 32 kHz: 16 ms frames, 8 ms apart */
  frame: number;
  hop: number;
  /** Below this is wind and traffic; above, beyond what most birds sing */
  minHz: number;
  maxHz: number;
  /** A bin's noise floor is this percentile of its power over the clip */
  noisePercentile: number;
  /** Power counts as sound when it is this many times the noise floor */
  noiseFactor: number;
  /** The loudest moment must be this many times the median, or nothing stands out */
  minContrast: number;
  /** A phrase starts above this share of the loudest moment and ends below the second */
  onShare: number;
  offShare: number;
  minPhraseS: number;
  /** Phrases closer than this are one phrase */
  minGapS: number;
  /** The share of the song's energy the reported band holds */
  bandShare: number;
  /** Phrases repeat when there are at least this many, this evenly spaced (std / mean) */
  minRepeats: number;
  maxIntervalSpread: number;
}

export const MEASURE: MeasureConfig = {
  frame: 512,
  hop: 256,
  minHz: 1000,
  maxHz: 12000,
  noisePercentile: 0.25,
  noiseFactor: 8,
  minContrast: 6,
  onShare: 0.3,
  offShare: 0.15,
  minPhraseS: 0.03,
  minGapS: 0.06,
  bandShare: 0.9,
  minRepeats: 3,
  maxIntervalSpread: 0.3,
};
