import { useEffect, useRef, useState } from 'react';
import type { BirdnetLabel, ModelManifest } from '../clients/model-manifest';
import {
  fetchGeoIndex,
  fetchLabels,
  fetchModelFile,
  loadManifest,
  type Progress,
} from '../clients/models';
import { BirdnetEngine } from '../listen/birdnet-engine';
import { birdnetWeek, topScores, windowStarts } from '../listen/birdnet';
import { resampleAll } from '../listen/resample';
import { environment, median, percentile, round } from './environment';
import { Report } from './Report';

const DECODE_RATE = 48000; // decode as a phone mic would deliver, then resample like Listen will
const THRESHOLD = 0.35; // BirdNET Live's default, for this spike only
const WARSAW = { lat: 52.23, lon: 21.01 };

interface Loaded {
  manifest: ModelManifest;
  engine: BirdnetEngine;
  labels: BirdnetLabel[];
  geoIndex: number[];
  report: Record<string, unknown>;
}

interface Detection {
  sci: string;
  en: string;
  group: string;
  bestScore: number;
  windows: number;
  geoScoreHere: number | null;
}

/**
 * Spike B: BirdNET+ V3.0 on ONNX Runtime Web, in a worker, on a real phone. Measures the
 * download, cold start and time per 3 s window, and runs the geomodel for Warsaw.
 */
export function BirdnetSpike() {
  const loaded = useRef<Loaded | null>(null);
  const [status, setStatus] = useState('Not loaded');
  const [progress, setProgress] = useState<Progress | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadReport, setLoadReport] = useState<Record<string, unknown> | null>(null);
  const [analysis, setAnalysis] = useState<Record<string, unknown> | null>(null);
  const [detections, setDetections] = useState<Detection[]>([]);

  useEffect(
    () => () => {
      loaded.current?.engine.terminate();
    },
    [],
  );

  async function load(): Promise<Loaded> {
    if (loaded.current) return loaded.current;
    setStatus('Loading the manifest');
    const manifest = await loadManifest();
    setStatus(`Downloading BirdNET (${String(round(manifest.birdnet.model.size / 1e6))} MB)`);
    const model = await fetchModelFile(manifest.birdnet.model, setProgress);
    setStatus('Downloading the geomodel');
    const geoModel = await fetchModelFile(manifest.geo.model, setProgress);
    const [labels, geoIndex] = await Promise.all([fetchLabels(manifest), fetchGeoIndex(manifest)]);
    setStatus('Starting the models');
    const started = performance.now();
    const engine = new BirdnetEngine(manifest, model.data, geoModel.data);
    const ready = await engine.ready;
    const report = {
      model: manifest.birdnet.name,
      modelMb: round(manifest.birdnet.model.size / 1e6),
      modelFromCache: model.fromCache,
      modelFetchMs: Math.round(model.ms),
      geoModelMb: round(manifest.geo.model.size / 1e6),
      geoFetchMs: Math.round(geoModel.ms),
      coldStartMs: Math.round(performance.now() - started),
      sessionMs: Math.round(ready.sessionMs),
      geoSessionMs: ready.geoSessionMs && Math.round(ready.geoSessionMs),
      backend: ready.backend,
    };
    loaded.current = { manifest, engine, labels, geoIndex, report };
    setLoadReport(report);
    setStatus('Ready');
    return loaded.current;
  }

  async function analyse(source: 'sample' | File) {
    setBusy(true);
    setError(null);
    try {
      const { manifest, engine, labels, geoIndex } = await load();
      const bytes =
        source === 'sample'
          ? (await fetchModelFile(manifest.sample.file)).data
          : await source.arrayBuffer();
      setStatus('Decoding');
      const decoded = await new OfflineAudioContext(1, 1, DECODE_RATE).decodeAudioData(bytes);
      const audio = resampleAll(
        decoded.getChannelData(0),
        DECODE_RATE,
        manifest.birdnet.sampleRate,
      );

      const week = birdnetWeek(new Date());
      const geo = await engine.geo(WARSAW.lat, WARSAW.lon, week);
      const geoByLabel = new Map<number, number>();
      geoIndex.forEach((label, output) => {
        if (label >= 0) geoByLabel.set(label, geo.scores[output] ?? 0);
      });

      const size = manifest.birdnet.sampleRate * manifest.birdnet.windowSeconds;
      const starts = windowStarts(audio.length, size, size);
      const times: number[] = [];
      const found = new Map<number, { best: number; windows: number }>();
      for (const [i, start] of starts.entries()) {
        setStatus(`Window ${String(i + 1)} of ${String(starts.length)}`);
        const { scores, ms } = await engine.predict(audio.subarray(start, start + size));
        times.push(ms);
        for (const { index, score } of topScores(scores, 5, THRESHOLD)) {
          const seen = found.get(index);
          found.set(index, {
            best: Math.max(score, seen?.best ?? 0),
            windows: (seen?.windows ?? 0) + 1,
          });
        }
      }

      const list = [...found.entries()]
        .map(([index, { best, windows }]) => {
          const label = labels[index];
          return {
            sci: label?.sci ?? '?',
            en: label?.en ?? '?',
            group: label?.group ?? '?',
            bestScore: round(best, 2),
            windows,
            geoScoreHere: geoByLabel.has(index) ? round(geoByLabel.get(index) ?? 0, 3) : null,
          };
        })
        .sort((a, b) => b.bestScore - a.bestScore);
      setDetections(list);

      const geoTop = topScores(geo.scores, 10).map(({ index, score }) => ({
        en: labels[geoIndex[index] ?? -1]?.en ?? '(not in the audio model)',
        geoScore: round(score, 3),
      }));
      const windowMs = manifest.birdnet.windowSeconds * 1000;
      setAnalysis({
        audio: source === 'sample' ? manifest.sample.name : source.name,
        seconds: round(audio.length / manifest.birdnet.sampleRate),
        windows: starts.length,
        msPerWindow: {
          median: round(median(times)),
          p95: round(percentile(times, 95)),
          first: round(times[0] ?? NaN),
        },
        shareOfRealTime: round(median(times) / windowMs, 3),
        geoMs: round(geo.ms),
        week,
        geoTopInWarsawThisWeek: geoTop,
        detections: list.slice(0, 10),
      });
      setStatus('Done');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      setStatus('Failed');
    } finally {
      setBusy(false);
      setProgress(null);
    }
  }

  return (
    <section>
      <h2>Spike B: BirdNET in the browser</h2>
      <p className="muted">
        Loads BirdNET+ V3.0 (68 MB on first run; cached after that), analyses a 2-minute sample
        recording window by window, and runs the geomodel for Warsaw this week.
      </p>
      <div className="actions">
        <button type="button" disabled={busy} onClick={() => void analyse('sample')}>
          Analyse the sample recording
        </button>
        <label>
          <span className="muted">Or a recording of your own: </span>
          <input
            type="file"
            accept="audio/*"
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void analyse(file);
            }}
          />
        </label>
      </div>
      <p role="status" data-testid="status">
        {status}
        {progress &&
          ` · ${String(Math.round((100 * progress.loaded) / progress.total))}% of ${String(round(progress.total / 1e6))} MB`}
      </p>
      {error && <p className="error">{error}</p>}
      {detections.length > 0 && (
        <table>
          <thead>
            <tr>
              <th>Species</th>
              <th>Best score</th>
              <th>Windows</th>
              <th>Geomodel, Warsaw this week</th>
            </tr>
          </thead>
          <tbody>
            {detections.map((d) => (
              <tr key={d.sci}>
                <td>
                  {d.en} <i>{d.sci}</i>
                </td>
                <td>{d.bestScore}</td>
                <td>{d.windows}</td>
                <td>{d.geoScoreHere ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <Report
        data={{ spike: 'B: BirdNET', environment: environment(), load: loadReport, analysis }}
      />
    </section>
  );
}
