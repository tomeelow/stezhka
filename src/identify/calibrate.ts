/**
 * Temperature scaling for per-species sigmoid scores (BirdNET's, and any score in 0..1):
 * the score's logit is divided by a temperature fitted on held-out data. T > 1 softens an
 * overconfident identifier, T < 1 sharpens a timid one, and the order never changes.
 */
export interface Calibration {
  method: 'temperature';
  temperature: number;
  /** The evaluation set the temperature was fitted on; null until one has been */
  evalSet: { name: string; sha256: string } | null;
}

const EPSILON = 1e-6;

export function calibrate(score: number, calibration: Calibration): number {
  const p = Math.min(Math.max(score, EPSILON), 1 - EPSILON);
  return 1 / (1 + Math.exp(-Math.log(p / (1 - p)) / calibration.temperature));
}

/** A score and whether its species was the right answer */
export interface Labelled {
  score: number;
  correct: boolean;
}

/** Mean binary log-loss of the scores at one temperature */
export function logLoss(samples: readonly Labelled[], temperature: number): number {
  const calibration: Calibration = { method: 'temperature', temperature, evalSet: null };
  let total = 0;
  for (const { score, correct } of samples) {
    const p = Math.min(Math.max(calibrate(score, calibration), EPSILON), 1 - EPSILON);
    total -= Math.log(correct ? p : 1 - p);
  }
  return total / Math.max(samples.length, 1);
}

/** The temperature (0.05–20) with the least log-loss, by golden-section search on its log */
export function fitTemperature(samples: readonly Labelled[]): number {
  const loss = (logT: number) => logLoss(samples, Math.exp(logT));
  const ratio = (Math.sqrt(5) - 1) / 2;
  let lo = Math.log(0.05);
  let hi = Math.log(20);
  for (let i = 0; i < 80; i++) {
    const a = hi - ratio * (hi - lo);
    const b = lo + ratio * (hi - lo);
    if (loss(a) < loss(b)) hi = b;
    else lo = a;
  }
  return Math.exp((lo + hi) / 2);
}
