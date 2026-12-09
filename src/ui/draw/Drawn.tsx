import { useMemo, type ButtonHTMLAttributes, type ReactNode } from 'react';
import type { DiscoveryKind } from '../tokens';
import { blobPath, framePath, rulePath } from './wobble';

/**
 * A pen-drawn frame behind its parent. The parent needs the `framed` class; the seed is
 * the element's own name, so the frame is the same on every render.
 */
export function Frame({ seed, dashed = false }: { seed: string; dashed?: boolean }) {
  const d = useMemo(() => framePath(seed), [seed]);
  return (
    <svg className="frame" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none">
      <path d={d} className={dashed ? 'dashed' : undefined} />
    </svg>
  );
}

type DrawnButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  seed: string;
  children: ReactNode;
};

export function DrawnButton({ seed, children, className, ...rest }: DrawnButtonProps) {
  return (
    <button type="button" {...rest} className={`drawn-button framed ${className ?? ''}`}>
      <Frame seed={seed} />
      {children}
    </button>
  );
}

/** A watercolour blob in a discovery colour, behind an icon or a note. */
export function Wash({ seed, kind }: { seed: string; kind: DiscoveryKind | 'note' }) {
  const d = useMemo(() => blobPath(seed), [seed]);
  return (
    <svg className={`wash wash-${kind}`} aria-hidden="true" viewBox="0 0 100 100">
      <path d={d} />
    </svg>
  );
}

/**
 * A pen stroke across the page. `draw` sketches it in (not under reduced motion);
 * `dashed` marks something not yet found or uncertain.
 */
export function InkLine({
  seed,
  draw = false,
  dashed = false,
}: {
  seed: string;
  draw?: boolean;
  dashed?: boolean;
}) {
  const d = useMemo(() => rulePath(seed), [seed]);
  const classes = [draw && 'ink-draw', dashed && 'dashed'].filter(Boolean).join(' ');
  return (
    <svg className="ink-line" aria-hidden="true" viewBox="0 0 100 6" preserveAspectRatio="none">
      <path d={d} pathLength={1} className={classes || undefined} />
    </svg>
  );
}

/** Graph paper, as under the live spectrogram. */
export function GraphPaper({ children, label }: { children?: ReactNode; label?: string }) {
  return (
    <div className="graph-paper" role={label ? 'img' : undefined} aria-label={label}>
      {children}
    </div>
  );
}

/** Shared SVG filters; rendered once near the root. */
export function InkDefs() {
  return (
    <svg className="ink-defs" aria-hidden="true" focusable="false">
      <filter id="watercolour" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={2} seed={7} />
        <feDisplacementMap in="SourceGraphic" scale={7} />
        <feGaussianBlur stdDeviation={0.5} />
      </filter>
      {/* A faint wobble that makes even strokes look pen-drawn */}
      <filter id="ink">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={1} seed={3} />
        <feDisplacementMap in="SourceGraphic" scale={0.6} />
      </filter>
    </svg>
  );
}
