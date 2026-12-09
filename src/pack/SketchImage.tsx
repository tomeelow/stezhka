import type { CSSProperties } from 'react';
import type { Sketch } from './schema';
import { sketchUrl } from './pack';

/**
 * A group sketch drawn in currentColor: the SVG is a mask over the text colour, so one
 * drawing serves every discovery colour.
 */
export function SketchImage({ sketch, size = 48 }: { sketch: Sketch; size?: number }) {
  const style = {
    '--sketch': `url("${sketchUrl(sketch)}")`,
    width: size,
    height: size,
  } as CSSProperties;
  return <span className="sketch" aria-hidden="true" style={style} />;
}
