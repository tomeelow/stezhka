/**
 * Streaming sample-rate conversion with a Blackman-windowed sinc low-pass.
 *
 * Phones record at 44.1 or 48 kHz; BirdNET wants 32 kHz. Plain linear interpolation
 * would fold everything above 16 kHz back into the band birds sing in, so the kernel
 * low-passes below the output's Nyquist frequency before sampling.
 *
 * Output sample k sits at input position k * step, computed from k rather than
 * accumulated, so the result does not depend on how the input is split into chunks.
 */

const PASSBAND = 0.9; // cutoff as a share of the lower Nyquist frequency
const HALF_WIDTH = 32; // kernel half-width, in samples of the lower rate
const TABLE_RESOLUTION = 128; // kernel values per input sample

export class StreamResampler {
  readonly inputRate: number;
  readonly outputRate: number;
  private readonly step: number;
  private readonly half: number;
  private readonly table: Float32Array;
  private buffer = new Float32Array(0);
  private bufferStart: number; // absolute input index of buffer[0]
  private received = 0; // input samples pushed so far
  private produced = 0; // output samples emitted so far

  constructor(inputRate: number, outputRate: number) {
    if (!(inputRate > 0 && outputRate > 0)) throw new RangeError('Sample rates must be positive');
    this.inputRate = inputRate;
    this.outputRate = outputRate;
    this.step = inputRate / outputRate;
    const scale = Math.max(1, this.step);
    this.half = Math.ceil(HALF_WIDTH * scale);
    this.table = buildKernel(this.half, (PASSBAND * 0.5) / scale);
    // Silence before the first sample, so the first outputs have full history
    this.buffer = new Float32Array(this.half);
    this.bufferStart = -this.half;
  }

  process(input: Float32Array): Float32Array {
    if (this.inputRate === this.outputRate) {
      this.received += input.length;
      this.produced += input.length;
      return input.slice();
    }
    this.append(input);
    this.received += input.length;

    // Output k needs input up to floor(k * step) + half
    const last = Math.floor((this.received - 1 - this.half) / this.step);
    const count = Math.max(0, last - this.produced + 1);
    const out = new Float32Array(count);
    for (let i = 0; i < count; i++) out[i] = this.sampleAt((this.produced + i) * this.step);
    this.produced += count;
    this.dropConsumed();
    return out;
  }

  /**
   * Emits the samples the look-ahead held back, as if the input ended in silence, so a
   * recording's last window isn't lost. Call once, after the last process().
   */
  flush(): Float32Array {
    const total = Math.ceil(this.received / this.step);
    if (this.inputRate === this.outputRate || total <= this.produced) return new Float32Array(0);
    this.append(new Float32Array(this.half));
    const out = new Float32Array(total - this.produced);
    for (let i = 0; i < out.length; i++) out[i] = this.sampleAt((this.produced + i) * this.step);
    this.produced = total;
    return out;
  }

  private sampleAt(t: number): number {
    const first = Math.floor(t) - this.half + 1;
    let acc = 0;
    for (let n = first; n <= first + 2 * this.half - 1; n++) {
      const x = t - n; // in (-half, half]
      const pos = (x + this.half) * TABLE_RESOLUTION;
      const i = Math.floor(pos);
      const frac = pos - i;
      const k0 = this.table[i] ?? 0;
      const k1 = this.table[i + 1] ?? 0;
      acc += (this.buffer[n - this.bufferStart] ?? 0) * (k0 + (k1 - k0) * frac);
    }
    return acc;
  }

  private append(input: Float32Array): void {
    const next = new Float32Array(this.buffer.length + input.length);
    next.set(this.buffer);
    next.set(input, this.buffer.length);
    this.buffer = next;
  }

  /** Keeps only the input the next output sample still needs. */
  private dropConsumed(): void {
    const needed = Math.floor(this.produced * this.step) - this.half + 1;
    const drop = needed - this.bufferStart;
    if (drop <= 0) return;
    this.buffer = this.buffer.slice(drop);
    this.bufferStart += drop;
  }
}

/** Windowed-sinc kernel sampled over [-half, half] input samples; cutoff in cycles per input sample. */
function buildKernel(half: number, cutoff: number): Float32Array {
  const size = 2 * half * TABLE_RESOLUTION + 1;
  const table = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const x = i / TABLE_RESOLUTION - half;
    const arg = 2 * cutoff * x;
    const sinc = x === 0 ? 1 : Math.sin(Math.PI * arg) / (Math.PI * arg);
    const w = (x + half) / (2 * half); // 0..1 across the window
    const blackman = 0.42 - 0.5 * Math.cos(2 * Math.PI * w) + 0.08 * Math.cos(4 * Math.PI * w);
    table[i] = 2 * cutoff * sinc * blackman;
  }
  return table;
}

/** Converts a whole recording at once. */
export function resampleAll(
  input: Float32Array,
  inputRate: number,
  outputRate: number,
): Float32Array {
  const resampler = new StreamResampler(inputRate, outputRate);
  const body = resampler.process(input);
  const tail = resampler.flush();
  const out = new Float32Array(body.length + tail.length);
  out.set(body);
  out.set(tail, body.length);
  return out;
}
