import { CALIBRATION } from '../config/calibration';
import { LISTEN } from '../config/listen';
import type { Calibration } from '../identify/calibrate';
import type { IdentifyResult } from '../identify/identify';
import { log } from '../log';
import type { Media, Observation } from '../notebook/observation';
import { PACK, speciesById } from '../pack/pack';
import type { BirdModel } from './bird-model';
import { startCapture, type Capture } from './capture';
import { birdHits, EventTracker, heardIn, ownHits, singers, type SoundEvent } from './events';
import { identifyEvent, type ClipBase, type EventEvidence } from './identify-event';
import type { MeasureRequest, MeasureResponse } from './measure.worker';
import { Recording } from './recording';
import { StreamResampler } from './resample';
import { encodeWav } from './wav';

/** One singer of a sound event as the page shows it: identified, with clues pointing into its clip. */
export interface HeardEvent {
  id: string;
  /** The sound event it belongs to; overlapping singers share one */
  soundId: string;
  evidence: EventEvidence;
  clipStartS: number;
  clipEndS: number;
  result: IdentifyResult;
  /** Still growing while the bird sings on */
  closed: boolean;
}

export type SessionState =
  | { status: 'listening' }
  | { status: 'paused' }
  | { status: 'stopped'; reason: 'user' | 'full' | 'micGone' };

export interface SessionCallbacks {
  /** Every singer of a sound event as it stands now: replaces what that event showed before */
  onSound: (soundId: string, singers: HeardEvent[]) => void;
  onState: (state: SessionState) => void;
}

const CLIP_ID = 'clip';

/**
 * One Listen session: the microphone, resampled to the model's rate and kept in memory;
 * overlapping 3 s windows sent to BirdNET, at most one at a time (when the phone falls
 * behind, the oldest waiting windows are skipped, never the newest); windows grouped
 * into events, each split into its singers; each singer measured and identified.
 */
export class ListenSession {
  readonly startedAt = new Date();
  readonly timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  readonly recording: Recording;
  private capture: Capture | null = null;
  private resampler: StreamResampler | null = null;
  private readonly tracker = new EventTracker(LISTEN);
  private readonly measurer = new Worker(new URL('./measure.worker.ts', import.meta.url), {
    type: 'module',
  });
  private readonly measuring = new Map<number, (m: MeasureResponse['measurement']) => void>();
  private nextMeasure = 1;
  /** The latest emission per event, so a slow measurement can't overwrite a newer one */
  private readonly versions = new Map<string, number>();
  private state: SessionState = { status: 'listening' };
  private nextWindow = 0; // in samples
  private busy = false;
  private skipped = 0;
  private wakeLock: WakeLockSentinel | null = null;
  private finished: Promise<void> | null = null;

  private constructor(
    private readonly model: BirdModel,
    private readonly callbacks: SessionCallbacks,
  ) {
    this.recording = new Recording(model.manifest.birdnet.sampleRate, LISTEN.maxSessionS);
    this.measurer.onmessage = (event: MessageEvent<MeasureResponse>) => {
      this.measuring.get(event.data.id)?.(event.data.measurement);
      this.measuring.delete(event.data.id);
    };
  }

  /** Call from a tap: the browser lets audio start only in answer to one. */
  static async start(model: BirdModel, callbacks: SessionCallbacks): Promise<ListenSession> {
    const session = new ListenSession(model, callbacks);
    try {
      session.capture = await startCapture((pcm) => {
        session.onPcm(pcm);
      });
    } catch (error) {
      session.measurer.terminate();
      throw error;
    }
    const { context, track } = session.capture;
    session.resampler = new StreamResampler(context.sampleRate, session.recording.sampleRate);
    context.onstatechange = () => {
      if (session.state.status === 'stopped') return;
      session.setState({ status: context.state === 'running' ? 'listening' : 'paused' });
    };
    track.onended = () => void session.stop('micGone');
    document.addEventListener('visibilitychange', session.onVisibility);
    void session.holdWakeLock();
    log.info('Listen started', { inputRate: context.sampleRate, hopS: LISTEN.hopS });
    return session;
  }

  get analyser(): AnalyserNode | null {
    return this.capture?.analyser ?? null;
  }

  async resume(): Promise<void> {
    await this.capture?.context.resume();
  }

  /** Stops the microphone, then hears out what was recorded but not yet analysed. */
  stop(reason: 'user' | 'full' | 'micGone' = 'user'): Promise<void> {
    this.finished ??= this.finish(reason);
    return this.finished;
  }

  /**
   * The find for an event, ready to save: its clip (or, if asked, the whole recording so
   * far) as WAV, with the identification's clues pointing into that clip.
   */
  toFind(event: HeardEvent, whole: boolean): { observation: Observation; media: Media } {
    const id = crypto.randomUUID();
    const mediaId = `${id}-clip`;
    const base: ClipBase = { evidenceId: CLIP_ID, startS: whole ? 0 : event.clipStartS };
    const endS = whole ? this.recording.seconds : event.clipEndS;
    const samples = this.recording.between(base.startS, endS);
    const { identification } = this.identify(event.evidence, base);
    // Widened: until the first fit, the constant's evalSet is the literal null
    const listen: Calibration = CALIBRATION.listen;
    const calibration = listen.evalSet?.sha256.slice(0, 8) ?? 'uncalibrated';
    return {
      observation: {
        id,
        kind: 'bird',
        observedAt: this.instant(event.evidence.startS),
        timeZone: this.timeZone,
        place: null,
        placeName: null,
        evidence: [
          {
            id: CLIP_ID,
            type: 'clip',
            mediaId,
            durationS: samples.length / this.recording.sampleRate,
          },
        ],
        identification,
        confirmedTaxonId: null,
        note: null,
        packVersion: PACK.version,
        identifierVersion: `birdnet-${this.model.manifest.birdnet.version}+cal-${calibration}`,
      },
      media: {
        id: mediaId,
        observationId: id,
        blob: new Blob([encodeWav(samples, this.recording.sampleRate)], { type: 'audio/wav' }),
      },
    };
  }

  private onPcm(pcm: Float32Array): void {
    if (this.state.status !== 'listening' || !this.resampler) return;
    if (!this.recording.append(this.resampler.process(pcm))) {
      void this.stop('full');
      return;
    }
    this.pump();
  }

  private get windowSize(): number {
    const { sampleRate, windowSeconds } = this.model.manifest.birdnet;
    return sampleRate * windowSeconds;
  }

  private get hop(): number {
    return Math.round(LISTEN.hopS * this.recording.sampleRate);
  }

  /** Sends the newest whole window, if the model is free and one is waiting. */
  private pump(): void {
    if (this.busy || this.finished) return;
    const latest = this.recording.length - this.windowSize;
    if (latest < this.nextWindow) return;
    const behind = Math.floor((latest - this.nextWindow) / this.hop);
    if (behind > 0) {
      this.skipped += behind;
      log.debug('Listen skipped windows', { behind, skipped: this.skipped });
    }
    const start = this.nextWindow + behind * this.hop;
    this.busy = true;
    void this.analyse(start).then(() => {
      this.busy = false;
      this.nextWindow = start + this.hop;
      this.pump();
    });
  }

  private async analyse(start: number): Promise<void> {
    const audio = new Float32Array(this.windowSize);
    audio.set(this.recording.slice(start, start + this.windowSize));
    try {
      const { scores, ms } = await this.model.engine.predict(audio);
      log.debug('BirdNET window', { ms: Math.round(ms) });
      const rate = this.recording.sampleRate;
      const { closed, current } = this.tracker.push({
        startS: start / rate,
        endS: Math.min(start + this.windowSize, this.recording.length) / rate,
        hits: birdHits(scores, this.model.birds, LISTEN),
      });
      if (closed) await this.emit(closed, true);
      if (current) await this.emit(current, false);
    } catch (error) {
      log.error('BirdNET window failed', { error: String(error) });
    }
  }

  private async finish(reason: 'user' | 'full' | 'micGone'): Promise<void> {
    this.setState({ status: 'stopped', reason });
    document.removeEventListener('visibilitychange', this.onVisibility);
    void this.wakeLock?.release();
    this.wakeLock = null;
    await this.capture?.stop();
    const tail = this.resampler?.flush();
    if (tail) this.recording.append(tail);

    // Wait for the window in flight, then hear out the rest, the last window ending at the end
    while (this.busy) await new Promise((resolve) => setTimeout(resolve, 20));
    const end = this.recording.length;
    for (let start = this.nextWindow; start < end - this.hop / 2; start += this.hop) {
      await this.analyse(Math.max(0, Math.min(start, end - this.windowSize)));
      if (start + this.windowSize >= end) break;
    }
    const open = this.tracker.finish();
    if (open) await this.emit(open, true);
    this.measurer.terminate();
    log.info('Listen stopped', {
      reason,
      seconds: Math.round(this.recording.seconds),
      skippedWindows: this.skipped,
    });
  }

  /** Identifies each singer of the event, each from its own span and its own birds. */
  private async emit(event: SoundEvent, closed: boolean): Promise<void> {
    const version = (this.versions.get(event.id) ?? 0) + 1;
    this.versions.set(event.id, version);
    const heard = await Promise.all(
      singers(event, LISTEN).map(async (singer): Promise<HeardEvent> => {
        const evidence: EventEvidence = {
          startS: singer.startS,
          endS: singer.endS,
          heard: heardIn(ownHits(singer), LISTEN.detectScore, LISTEN.candidatesPerWindow),
          measurement: await this.measure(singer),
        };
        const clipStartS = Math.max(0, singer.startS - LISTEN.clipPadS);
        return {
          id: singer.id,
          soundId: event.id,
          evidence,
          clipStartS,
          clipEndS: Math.min(this.recording.seconds, singer.endS + LISTEN.clipPadS),
          result: this.identify(evidence, { evidenceId: CLIP_ID, startS: clipStartS }),
          closed,
        };
      }),
    );
    if (this.versions.get(event.id) !== version) return;
    this.callbacks.onSound(event.id, heard);
  }

  private identify(evidence: EventEvidence, clip: ClipBase): IdentifyResult {
    return identifyEvent(
      evidence,
      clip,
      this.model.labels,
      { observedAt: this.instant(evidence.startS), timeZone: this.timeZone },
      speciesById,
    );
  }

  private measure(span: { startS: number; endS: number }): Promise<MeasureResponse['measurement']> {
    const id = this.nextMeasure++;
    const samples = this.recording.between(span.startS, span.endS);
    return new Promise((resolve) => {
      this.measuring.set(id, resolve);
      const request: MeasureRequest = { id, samples, sampleRate: this.recording.sampleRate };
      this.measurer.postMessage(request, [samples.buffer]);
    });
  }

  private instant(sessionS: number): string {
    return new Date(this.startedAt.getTime() + sessionS * 1000).toISOString();
  }

  private setState(state: SessionState): void {
    this.state = state;
    this.callbacks.onState(state);
  }

  /** The screen stays on while listening; the browser drops the lock when the page hides. */
  private async holdWakeLock(): Promise<void> {
    if (this.state.status === 'stopped' || document.visibilityState !== 'visible') return;
    try {
      this.wakeLock = await navigator.wakeLock.request('screen');
    } catch {
      this.wakeLock = null; // unsupported or refused (low battery): listening goes on
    }
  }

  private readonly onVisibility = () => {
    if (document.visibilityState === 'visible') void this.holdWakeLock();
  };
}
