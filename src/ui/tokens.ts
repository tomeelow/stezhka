/**
 * The notebook's design tokens. Components use these (through the CSS variables that
 * `cssVariables` writes), never raw values; a test fails on hex colours anywhere else in src/.
 */

/** Backgrounds that text sits on. */
export const surface = {
  paper: '#F3ECDC',
  card: '#FBF7EE',
} as const;

/**
 * Text colours. Each reaches 4.5:1 on both surfaces (tested). The brief's sky blue
 * (#5B7F96, 3.6:1) and ochre (#A8741F, 3.4:1) are too light for text, so text in those
 * roles uses darker variants of the same hue.
 */
export const text = {
  ink: '#2A2722',
  faded: '#5B544A',
  bird: '#4C6B7E',
  plant: '#4F6B32',
  track: '#9C4A2A',
  note: '#8A5F19',
} as const;

/**
 * Discovery colours for washes, icons, bars and large marks. They differ in lightness as
 * well as hue (tested), so a bird, a tree and a track stay apart in greyscale. The brief's
 * rust (#9C4A2A) had almost the moss's lightness, so the mark rust is darker.
 */
export const discovery = {
  bird: '#5B7F96',
  plant: '#4F6B32',
  track: '#7A3A21',
} as const;

export type DiscoveryKind = keyof typeof discovery;

/** Decoration: never text. */
export const mark = {
  ink: '#2A2722',
  note: '#A8741F',
  noteWash: '#E6C98A',
  rule: '#B9AE97',
  grid: '#D8CDB5',
  gridMajor: '#C4B79B',
} as const;

export const font = {
  heading: "'Fraunces Variable', 'Literata Variable', Georgia, serif",
  /** Fraunces has no Cyrillic: Ukrainian headings are set in Literata (ADR-008). */
  headingCyrillic: "'Literata Variable', Georgia, serif",
  body: "'Inter Variable', system-ui, sans-serif",
  hand: "'Caveat Variable', cursive",
} as const;

/** Type scale in rem; the root is 16 px. */
export const size = {
  hand: '1.25rem',
  small: '0.8125rem',
  body: '0.9375rem',
  lead: '1.0625rem',
  h3: '1.1875rem',
  h2: '1.3125rem',
  h1: '2rem',
} as const;

export const space = {
  xs: '0.25rem',
  s: '0.5rem',
  m: '0.75rem',
  l: '1rem',
  xl: '1.25rem',
  xxl: '2rem',
} as const;

/** The smallest touch target, drawn buttons included (checked in Playwright). */
export const touchTarget = '44px';

/** Every token as a CSS custom property: `--text-ink`, `--space-m`, … */
export function cssVariables(): Record<string, string> {
  const groups = { surface, text, discovery, mark, font, size, space };
  const entries = Object.entries(groups).flatMap(([group, values]) =>
    Object.entries(values).map(([name, value]) => [`--${group}-${kebab(name)}`, value] as const),
  );
  return Object.fromEntries([...entries, ['--touch-target', touchTarget]]);
}

function kebab(name: string): string {
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}
