/**
 * A session's audio at the model's rate, kept in memory so a song's clip can be cut out
 * after it was heard. Bounded: `append` refuses what would go past `maxSeconds`.
 */
export class Recording {
  private readonly chunks: Float32Array[] = [];
  private total = 0;
  private readonly capacity: number;

  constructor(
    readonly sampleRate: number,
    maxSeconds: number,
  ) {
    this.capacity = Math.round(maxSeconds * sampleRate);
  }

  get length(): number {
    return this.total;
  }

  get seconds(): number {
    return this.total / this.sampleRate;
  }

  /** Keeps what fits; false once the recording is full. */
  append(samples: Float32Array): boolean {
    const room = this.capacity - this.total;
    const kept = samples.length <= room ? samples : samples.subarray(0, room);
    if (kept.length > 0) {
      this.chunks.push(kept.slice());
      this.total += kept.length;
    }
    return kept.length === samples.length;
  }

  /** Samples [from, to), clamped to what was recorded. */
  slice(from: number, to: number): Float32Array {
    const start = Math.max(0, Math.floor(from));
    const end = Math.min(this.total, Math.ceil(to));
    const out = new Float32Array(Math.max(0, end - start));
    let offset = 0;
    for (const chunk of this.chunks) {
      const lo = Math.max(start - offset, 0);
      const hi = Math.min(end - offset, chunk.length);
      if (lo < hi) out.set(chunk.subarray(lo, hi), offset + lo - start);
      offset += chunk.length;
      if (offset >= end) break;
    }
    return out;
  }

  /** The stretch between two times, in seconds. */
  between(startS: number, endS: number): Float32Array {
    return this.slice(startS * this.sampleRate, endS * this.sampleRate);
  }
}
