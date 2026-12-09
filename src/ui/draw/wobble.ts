/**
 * Seeded hand-drawn geometry. Every drawn element passes a stable seed (its own name),
 * so a frame looks the same on every render instead of shimmering.
 *
 * Paths are in a 100×100 box, stretched by the SVG with preserveAspectRatio="none".
 */

/** FNV-1a: a stable 32-bit number from a string. */
export function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** mulberry32: a small, fast PRNG; returns numbers in [0, 1). */
export function random(seed: string): () => number {
  let state = hashSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Point = readonly [number, number];

const round = (value: number) => Math.round(value * 10) / 10;
const clamp = (value: number) => Math.min(100, Math.max(0, value));
/** Path coordinates, rounded to keep the markup short. */
const coords = (...points: Point[]) =>
  points.map(([x, y]) => `${String(round(x))} ${String(round(y))}`).join(' ');

/**
 * A rectangle whose sides bow and whose corners miss by a little, like a ruled pen frame.
 * Points stay within `jitter * 2` of the box.
 */
export function framePath(seed: string, jitter = 1.6): string {
  const next = random(seed);
  const j = () => (next() - 0.5) * 2 * jitter;
  // Corners sit on the box's edge and may lean a little outside it (the SVG doesn't clip)
  const lo = 0.5;
  const hi = 100 - lo;
  const corners: Point[] = [
    [lo + j(), lo + j()],
    [hi + j(), lo + j()],
    [hi + j(), hi + j()],
    [lo + j(), hi + j()],
  ];
  const sides = corners.map(([x1, y1], i) => {
    const [x2, y2] = corners[(i + 1) % 4] ?? corners[0] ?? [lo, lo];
    const c1: Point = [x1 + (x2 - x1) / 3 + j(), y1 + (y2 - y1) / 3 + j()];
    const c2: Point = [x1 + ((x2 - x1) * 2) / 3 + j(), y1 + ((y2 - y1) * 2) / 3 + j()];
    return `C${coords(c1, c2, [x2, y2])}`;
  });
  return `M${coords(corners[0] ?? [lo, lo])} ${sides.join(' ')} Z`;
}

/** A soft, irregular blob for a watercolour wash. */
export function blobPath(seed: string, points = 7, wobble = 0.18): string {
  const next = random(seed);
  const turn = next() * Math.PI * 2;
  const vertices: Point[] = Array.from({ length: points }, (_, i) => {
    const angle = turn + (i / points) * Math.PI * 2;
    const radius = 40 * (1 - wobble + next() * wobble * 2);
    return [50 + Math.cos(angle) * radius, 50 + Math.sin(angle) * radius];
  });
  // Closed Catmull-Rom spline through the vertices, as cubic Béziers
  const at = (i: number): Point => vertices[(i + points) % points] ?? [50, 50];
  const segments = vertices.map((_, i) => {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1: Point = [clamp(p1[0] + (p2[0] - p0[0]) / 6), clamp(p1[1] + (p2[1] - p0[1]) / 6)];
    const c2: Point = [clamp(p2[0] - (p3[0] - p1[0]) / 6), clamp(p2[1] - (p3[1] - p1[1]) / 6)];
    return `C${coords(c1, c2, p2)}`;
  });
  return `M${coords(at(0))} ${segments.join(' ')} Z`;
}

/** A horizontal pen stroke across a 100×6 box. */
export function rulePath(seed: string): string {
  const next = random(seed);
  const at = (x: number): Point => [x, 3 + (next() - 0.5) * 2.4];
  return `M${coords(at(0.5))} C${coords(at(25), at(50), at(66))} S${coords(at(90), at(99.5))}`;
}

/**
 * A loop sketched around something, as a hand circles a note: an ellipse in the 100×100
 * box whose radius wanders, drawn a little past where it began.
 */
export function loopPath(seed: string, points = 14, overshoot = 0.12): string {
  const next = random(seed);
  const turn = next() * Math.PI * 2;
  const steps = Math.round(points * (1 + overshoot));
  const at = (i: number): Point => {
    const angle = turn + (i / points) * Math.PI * 2;
    // Spirals slightly inwards, so the overshoot doesn't retrace the start
    const shrink = 1 - (0.06 * i) / steps;
    const radius = (0.9 + next() * 0.1) * shrink;
    return [clamp(50 + Math.cos(angle) * 48 * radius), clamp(50 + Math.sin(angle) * 46 * radius)];
  };
  const vertices = Array.from({ length: steps + 1 }, (_, i) => at(i));
  const segments = vertices.slice(1).map((p, i) => {
    const [p0, p1] = [vertices[i - 1] ?? vertices[i] ?? p, vertices[i] ?? p];
    const p3 = vertices[i + 2] ?? p;
    const c1: Point = [clamp(p1[0] + (p[0] - p0[0]) / 6), clamp(p1[1] + (p[1] - p0[1]) / 6)];
    const c2: Point = [clamp(p[0] - (p3[0] - p1[0]) / 6), clamp(p[1] - (p3[1] - p1[1]) / 6)];
    return `C${coords(c1, c2, p)}`;
  });
  return `M${coords(vertices[0] ?? [50, 50])} ${segments.join(' ')}`;
}
