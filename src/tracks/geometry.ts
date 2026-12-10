/** Points in a photo's own pixels, and the shapes measured from them. */
export interface Point {
  x: number;
  y: number;
}

export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);

export interface Ellipse {
  center: Point;
  /** Full axis lengths, in pixels */
  major: number;
  minor: number;
  /** Of the major axis, in radians from the x axis */
  angle: number;
}

/** Solves a small square system by Gaussian elimination with partial pivoting; null if singular */
function solve(matrix: number[][], rhs: number[]): number[] | null {
  const n = rhs.length;
  const a = matrix.map((row, i) => [...row, rhs[i] ?? 0]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++)
      if (Math.abs(a[r]?.[col] ?? 0) > Math.abs(a[pivot]?.[col] ?? 0)) pivot = r;
    const top = a[pivot];
    const here = a[col];
    if (!top || !here || Math.abs(top[col] ?? 0) < 1e-12) return null;
    a[pivot] = here;
    a[col] = top;
    for (let r = 0; r < n; r++) {
      const row = a[r];
      if (r === col || !row) continue;
      const factor = (row[col] ?? 0) / (top[col] ?? 1);
      for (let c = col; c <= n; c++) row[c] = (row[c] ?? 0) - factor * (top[c] ?? 0);
    }
  }
  return a.map((row, i) => (row[n] ?? 0) / (row[i] ?? 1));
}

/**
 * The ellipse through points tapped round a coin's edge: a least-squares conic
 * Ax² + Bxy + Cy² + Dx + Ey = 1 about the points' centroid. A coin seen from straight
 * above is a circle; the narrower the ellipse, the more the phone was tilted. Null with
 * fewer than five points, or when they don't lie on an ellipse.
 */
export function fitEllipse(points: readonly Point[]): Ellipse | null {
  if (points.length < 5) return null;
  const mean = {
    x: points.reduce((s, p) => s + p.x, 0) / points.length,
    y: points.reduce((s, p) => s + p.y, 0) / points.length,
  };
  // Scaled to about unit size, so the normal equations stay well conditioned
  const unit = Math.max(...points.map((p) => distance(p, mean))) || 1;
  const rows = points.map((p) => {
    const x = (p.x - mean.x) / unit;
    const y = (p.y - mean.y) / unit;
    return [x * x, x * y, y * y, x, y];
  });
  const normal = [0, 1, 2, 3, 4].map((i) =>
    [0, 1, 2, 3, 4].map((j) => rows.reduce((s, r) => s + (r[i] ?? 0) * (r[j] ?? 0), 0)),
  );
  const rhs = [0, 1, 2, 3, 4].map((i) => rows.reduce((s, r) => s + (r[i] ?? 0), 0));
  const conic = solve(normal, rhs);
  if (!conic) return null;
  const [A = 0, B = 0, C = 0, D = 0, E = 0] = conic;

  const centre = solve(
    [
      [2 * A, B],
      [B, 2 * C],
    ],
    [-D, -E],
  );
  if (!centre) return null;
  const [cx = 0, cy = 0] = centre;
  // The conic's value at its centre: A u² + B uv + C v² = -F there
  const F = A * cx * cx + B * cx * cy + C * cy * cy + D * cx + E * cy - 1;
  const mid = (A + C) / 2;
  const half = Math.hypot((A - C) / 2, B / 2);
  const [l1, l2] = [mid - half, mid + half];
  if (!(l1 > 0 && l2 > 0 && F < 0) && !(l1 < 0 && l2 < 0 && F > 0)) return null;
  const a = Math.sqrt(-F / l1);
  const b = Math.sqrt(-F / l2);
  // The eigenvector of the smaller eigenvalue points along the major axis
  const angle = 0.5 * Math.atan2(B, A - C) + Math.PI / 2;
  return {
    center: { x: mean.x + cx * unit, y: mean.y + cy * unit },
    major: 2 * Math.max(a, b) * unit,
    minor: 2 * Math.min(a, b) * unit,
    angle,
  };
}

/** How round the coin looks: 1 from straight above, less the more the photo is tilted */
export const roundness = (e: Ellipse): number => e.minor / e.major;

/**
 * Millimetres per pixel from a coin of known diameter. A tilted coin keeps its true
 * diameter along the major axis, so that is the one that sets the scale.
 */
export const coinScale = (e: Ellipse, diameterMm: number): number => diameterMm / e.major;

/** Millimetres per pixel from a line of known length (the user's palm, measured once) */
export const lineScale = (a: Point, b: Point, lengthMm: number): number | null => {
  const px = distance(a, b);
  return px > 0 ? lengthMm / px : null;
};
