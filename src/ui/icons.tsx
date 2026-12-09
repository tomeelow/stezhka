/**
 * The icon family: ink line drawings with slightly uneven strokes, all on a 32×32 grid.
 * Drawn in currentColor, so the caller picks ink or a discovery colour.
 */

const paths = {
  bird: (
    <>
      <path d="M5 18.5C5 12.4 9.4 9.8 13.8 10.6 16.4 6.6 21.2 6.6 23 9.7L27 10.8 23.3 12.7C24.3 18.1 19.5 22.5 13.4 22.4 9.4 22.4 6.6 20.7 5 18.5Z" />
      <path d="M5 18.5 1.6 16.9M5.4 19.6 2.2 21.5M12.9 22.5 12 26.6M16.5 22.3 17 26.6" />
      <path d="M28.6 4C30.8 6.2 30.9 9.6 28.9 11.9" />
      <circle cx="19.6" cy="10.9" r="0.8" fill="currentColor" stroke="none" />
    </>
  ),
  leaf: (
    <>
      <path d="M5 27C4.6 13.6 14 4.8 28 4.4 28.4 18.4 20 27.4 6 27Z" />
      <path d="M5 27 20.6 11.4M11.4 20.6 11 14.2M15.6 16.4 21.6 16.8" />
    </>
  ),
  paw: (
    <>
      <ellipse cx="8" cy="12" rx="2.6" ry="3.4" />
      <ellipse cx="13.6" cy="6.6" rx="2.6" ry="3.4" />
      <ellipse cx="19.4" cy="6.8" rx="2.6" ry="3.4" />
      <ellipse cx="24.8" cy="12.2" rx="2.6" ry="3.4" />
      <path d="M10 23C10 16.4 22 16.2 22.2 23 22.4 27.4 18.2 28.4 16 26.4 13.8 28.4 9.8 27.4 10 23Z" />
    </>
  ),
  notebook: (
    <>
      <path d="M6.6 4.5C12 4 20 4.8 25.6 4.3 26.1 12 25 20 25.9 27.7 19.5 27.2 12.5 28.3 6.9 27.5 6.1 20 7.2 12 6.6 4.5Z" />
      <path d="M11.5 10.9 20.8 10.7M11.2 16 20 16.3M11.5 21.1 17.1 20.8" />
    </>
  ),
  collection: (
    <path d="M5.3 5.6 13.9 5.3 14.1 13.9 5.6 14.1ZM18.1 5.3 26.7 5.9 26.4 14.1 17.9 13.9ZM5.6 17.9 14.1 18.1 13.9 26.7 5.3 26.4ZM17.9 18.1 26.4 17.9 26.7 26.4 18.1 26.7Z" />
  ),
  play: (
    <path d="M9.6 6.2C9.9 12.6 9.4 19.4 9.8 25.8 15.4 22.4 21 19.4 25.6 16.1 20.6 12.6 15.2 9.4 9.6 6.2Z" />
  ),
  map: (
    <path d="M4 8 11.5 5.1 20.5 8.3 28 5.3 28.3 24 20.5 26.9 11.5 23.7 4.3 26.7ZM11.5 5.1 11.5 23.7M20.5 8.3 20.5 26.9" />
  ),
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name, size = 32 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="icon"
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

export const ICON_NAMES = Object.keys(paths) as IconName[];
