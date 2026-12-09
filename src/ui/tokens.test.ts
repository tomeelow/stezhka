import { describe, expect, it } from 'vitest';
import { discovery, surface, text } from './tokens';

function channel(value: number): number {
  const c = value / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

/** WCAG 2 relative luminance. */
function luminance(hex: string): number {
  const n = Number.parseInt(hex.slice(1), 16);
  return 0.2126 * channel(n >> 16) + 0.7152 * channel((n >> 8) & 255) + 0.0722 * channel(n & 255);
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (light + 0.05) / (dark + 0.05);
}

describe('text contrast', () => {
  const pairs = Object.entries(text).flatMap(([name, colour]) =>
    Object.entries(surface).map(([on, background]) => [name, on, colour, background] as const),
  );

  it.each(pairs)('%s on %s reaches 4.5:1', (_name, _on, colour, background) => {
    expect(contrast(colour, background)).toBeGreaterThanOrEqual(4.5);
  });
});

describe('discovery colours', () => {
  const kinds = Object.entries(discovery);
  const pairs = kinds.flatMap(([a, ca], i) =>
    kinds.slice(i + 1).map(([b, cb]) => [a, b, ca, cb] as const),
  );

  // About 1.4:1 is the gap between the brief's sky blue and moss, which read apart in greyscale.
  it.each(pairs)('%s and %s differ in lightness', (_a, _b, ca, cb) => {
    expect(contrast(ca, cb)).toBeGreaterThanOrEqual(1.35);
  });
});
