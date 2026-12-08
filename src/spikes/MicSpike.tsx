import { useEffect, useRef, useState } from 'react';
import { RAW_AUDIO, startCapture, type Capture } from '../listen/capture';
import { StreamResampler } from '../listen/resample';
import { drawSpectrogramColumn } from '../listen/spectrogram';
import { environment, round } from './environment';
import { Report } from './Report';

const BIRDNET_RATE = 32000;

interface Measured {
  pcmSamplesPerSecond: number;
  resampledPerSecond: number;
  spectrogramFps: number;
}

/**
 * Spike A: raw microphone audio on a real phone. Checks that voice processing is off,
 * what sample rate the phone runs at, that the tap delivers every sample, that the
 * spectrogram keeps up, and what screen lock, app switches and calls do.
 */
export function MicSpike() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const capture = useRef<Capture | null>(null);
  const stopLoop = useRef<() => void>(() => undefined);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [events, setEvents] = useState<string[]>([]);
  const [measured, setMeasured] = useState<Measured | null>(null);
  const [info, setInfo] = useState<{
    contextSampleRate: number;
    baseLatencyMs: number;
    trackSettings: MediaTrackSettings;
    wakeLock: string;
  } | null>(null);

  const log = (event: string) => {
    const seconds = (performance.now() / 1000).toFixed(1);
    setEvents((previous) => [...previous, `${seconds}s ${event}`]);
  };

  async function start() {
    setError(null);
    let pcm = 0;
    let resampled = 0;
    let frames = 0;
    try {
      let resampler: StreamResampler | null = null;
      const c = await startCapture((samples) => {
        pcm += samples.length;
        resampled += resampler?.process(samples).length ?? 0;
      });
      resampler = new StreamResampler(c.context.sampleRate, BIRDNET_RATE);
      capture.current = c;

      c.context.onstatechange = () => {
        log(`audio context: ${c.context.state}`);
      };
      c.track.onmute = () => {
        log('mic track muted');
      };
      c.track.onunmute = () => {
        log('mic track unmuted');
      };
      c.track.onended = () => {
        log('mic track ended');
      };

      let wakeLock = 'unsupported';
      if ('wakeLock' in navigator) {
        try {
          const lock = await navigator.wakeLock.request('screen');
          wakeLock = 'held';
          lock.onrelease = () => {
            log('wake lock released');
          };
        } catch (e) {
          wakeLock = `refused: ${e instanceof Error ? e.message : String(e)}`;
        }
      }
      setInfo({
        contextSampleRate: c.context.sampleRate,
        baseLatencyMs: round(c.context.baseLatency * 1000),
        trackSettings: c.track.getSettings(),
        wakeLock,
      });

      const spectrum = new Float32Array(c.analyser.frequencyBinCount);
      const context2d = canvas.current?.getContext('2d') ?? null;
      let raf = 0;
      const draw = () => {
        c.analyser.getFloatFrequencyData(spectrum);
        if (context2d) drawSpectrogramColumn(context2d, spectrum, c.context.sampleRate);
        frames++;
        raf = requestAnimationFrame(draw);
      };
      raf = requestAnimationFrame(draw);

      let last = performance.now();
      const timer = setInterval(() => {
        const now = performance.now();
        const seconds = (now - last) / 1000;
        setMeasured({
          pcmSamplesPerSecond: Math.round(pcm / seconds),
          resampledPerSecond: Math.round(resampled / seconds),
          spectrogramFps: round(frames / seconds),
        });
        pcm = 0;
        resampled = 0;
        frames = 0;
        last = now;
      }, 2000);
      stopLoop.current = () => {
        cancelAnimationFrame(raf);
        clearInterval(timer);
      };
      setRunning(true);
      log('listening');
    } catch (e) {
      setError(e instanceof Error ? `${e.name}: ${e.message}` : String(e));
    }
  }

  async function stop() {
    stopLoop.current();
    await capture.current?.stop();
    capture.current = null;
    setRunning(false);
    log('stopped');
  }

  useEffect(() => {
    const onVisibility = () => {
      log(`page ${document.visibilityState}`);
    };
    const onPageHide = () => {
      log('page hidden (pagehide)');
    };
    document.addEventListener('visibilitychange', onVisibility);
    addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      removeEventListener('pagehide', onPageHide);
      stopLoop.current();
      void capture.current?.stop();
    };
  }, []);

  return (
    <section>
      <h2>Spike A: the mic on a real phone</h2>
      <p className="muted">
        Start, whistle or play birdsong, then lock the screen, switch apps and come back. Watch the
        event log.
      </p>
      <div className="actions">
        <button type="button" disabled={running} onClick={() => void start()}>
          Start listening
        </button>
        <button type="button" disabled={!running} onClick={() => void stop()}>
          Stop
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      <canvas ref={canvas} width={600} height={240} aria-label="Live spectrogram, 0 to 12 kHz" />
      <Report
        data={{
          spike: 'A: mic',
          environment: environment(),
          requested: RAW_AUDIO,
          ...info,
          measured,
          expected: info && {
            pcmSamplesPerSecond: info.contextSampleRate,
            resampledPerSecond: BIRDNET_RATE,
            spectrogramFps: '≥ 30',
          },
          events,
        }}
      />
    </section>
  );
}
