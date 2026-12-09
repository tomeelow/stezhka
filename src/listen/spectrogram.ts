import { mark } from '../ui/tokens';

/** The live spectrogram: ink on transparent canvas, so the graph paper shows through. */

export const MAX_HZ = 12000; // birdsong lives below this
export const VISIBLE_S = 10;
const MIN_DB = -110;
const MAX_DB = -30;

const INK = mark.ink;

/**
 * Scrolls in step with the recording's own clock: `draw(nowS)` adds the columns for the
 * time since the last call, so annotations placed by time line up with the sound.
 */
export class SpectrogramPainter {
  private readonly context: CanvasRenderingContext2D;
  private drawnS = 0;
  private spectrum = new Float32Array(0);

  constructor(private readonly canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No 2D canvas');
    this.context = context;
  }

  draw(analyser: AnalyserNode, nowS: number): void {
    const { width, height } = this.canvas;
    const pxPerS = width / VISIBLE_S;
    const columns = Math.floor(nowS * pxPerS) - Math.floor(this.drawnS * pxPerS);
    if (columns <= 0) return;
    this.drawnS = nowS;
    if (this.spectrum.length !== analyser.frequencyBinCount)
      this.spectrum = new Float32Array(analyser.frequencyBinCount);
    analyser.getFloatFrequencyData(this.spectrum);

    const c = this.context;
    // Shift left, replacing rather than blending, so transparent stays transparent
    c.globalCompositeOperation = 'copy';
    c.drawImage(this.canvas, -columns, 0);
    c.globalCompositeOperation = 'source-over';

    const binHz = analyser.context.sampleRate / 2 / this.spectrum.length;
    const bins = Math.min(this.spectrum.length, Math.floor(MAX_HZ / binHz));
    const rowHeight = height / (MAX_HZ / binHz);
    c.fillStyle = INK;
    for (let bin = 0; bin < bins; bin++) {
      const db = this.spectrum[bin] ?? MIN_DB;
      const level = Math.min(1, Math.max(0, (db - MIN_DB) / (MAX_DB - MIN_DB)));
      if (level < 0.05) continue;
      c.globalAlpha = level;
      c.fillRect(width - columns, height - (bin + 1) * rowHeight, columns, rowHeight + 0.5);
    }
    c.globalAlpha = 1;
  }

  clear(): void {
    this.context.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.drawnS = 0;
  }
}
