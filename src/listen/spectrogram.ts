/** Draws one spectrogram column per call at the right edge, scrolling the rest left. */

const MAX_HZ = 12000; // birdsong lives below this
const MIN_DB = -110;
const MAX_DB = -30;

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
    // Ink on paper: quiet is paper (#F3ECDC), loud is ink (#2A2722)
    const r = Math.round(243 + (42 - 243) * level);
    const g = Math.round(236 + (39 - 236) * level);
    const b = Math.round(220 + (34 - 220) * level);
    context.fillStyle = `rgb(${String(r)} ${String(g)} ${String(b)})`;
    context.fillRect(
      width - columnWidth,
      height - (bin + 1) * rowHeight,
      columnWidth,
      rowHeight + 1,
    );
  }
}
