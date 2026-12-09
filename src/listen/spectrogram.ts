import { mark, surface } from '../ui/tokens';

/** Draws one spectrogram column per call at the right edge, scrolling the rest left. */

const MAX_HZ = 12000; // birdsong lives below this
const MIN_DB = -110;
const MAX_DB = -30;

function rgb(hex: string): [number, number, number] {
  const n = Number.parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255];
}

// Ink on paper: quiet is paper, loud is ink
const QUIET = rgb(surface.paper);
const LOUD = rgb(mark.ink);

export function drawSpectrogramColumn(
  context: CanvasRenderingContext2D,
  spectrum: Float32Array,
  sampleRate: number,
  columnWidth = 2,
): void {
  const { width, height } = context.canvas;
  context.drawImage(context.canvas, -columnWidth, 0);
  const binHz = sampleRate / 2 / spectrum.length;
  const bins = Math.min(spectrum.length, Math.floor(MAX_HZ / binHz));
  const rowHeight = height / bins;
  for (let bin = 0; bin < bins; bin++) {
    const db = spectrum[bin] ?? MIN_DB;
    const level = Math.min(1, Math.max(0, (db - MIN_DB) / (MAX_DB - MIN_DB)));
    const [r, g, b] = QUIET.map((quiet, i) => Math.round(quiet + ((LOUD[i] ?? 0) - quiet) * level));
    context.fillStyle = `rgb(${String(r)} ${String(g)} ${String(b)})`;
    context.fillRect(
      width - columnWidth,
      height - (bin + 1) * rowHeight,
      columnWidth,
      rowHeight + 1,
    );
  }
}
