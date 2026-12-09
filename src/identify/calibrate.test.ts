import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { calibrate, fitTemperature, type Calibration, type Labelled } from './calibrate';

const at = (temperature: number): Calibration => ({
  method: 'temperature',
  temperature,
  evalSet: null,
});
const score = fc.double({ min: 0.001, max: 0.999, noNaN: true });

describe('calibrate', () => {
  it('passes scores through at temperature 1', () => {
    fc.assert(fc.property(score, (s) => Math.abs(calibrate(s, at(1)) - s) < 1e-9));
  });

  it('never changes the order of two scores', () => {
    fc.assert(
      fc.property(score, score, fc.double({ min: 0.1, max: 10, noNaN: true }), (a, b, t) => {
        fc.pre(a < b);
        return calibrate(a, at(t)) <= calibrate(b, at(t));
      }),
    );
  });

  it('pulls scores towards ½ above temperature 1, and away from it below', () => {
    expect(calibrate(0.9, at(2))).toBeLessThan(0.9);
    expect(calibrate(0.9, at(2))).toBeGreaterThan(0.5);
    expect(calibrate(0.9, at(0.5))).toBeGreaterThan(0.9);
  });
});

describe('fitTemperature', () => {
  /** Scores from an identifier overconfident by `temperature`, with outcomes drawn honestly */
  function overconfident(temperature: number, n: number): Labelled[] {
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    return Array.from({ length: n }, () => {
      const trueLogit = (random() - 0.5) * 8;
      const truth = 1 / (1 + Math.exp(-trueLogit));
      return { score: 1 / (1 + Math.exp(-trueLogit * temperature)), correct: random() < truth };
    });
  }

  it.each([0.5, 1, 2.5])('recovers a temperature of %d', (temperature) => {
    expect(fitTemperature(overconfident(temperature, 20_000))).toBeCloseTo(temperature, 0);
  });
});
