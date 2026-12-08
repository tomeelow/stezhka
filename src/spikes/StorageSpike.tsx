import { useEffect, useState } from 'react';
import { isCached, loadManifest } from '../clients/models';
import { environment, round } from './environment';
import { Report } from './Report';

const BLOB_BYTES = 1024 * 1024;

function request<T>(r: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    r.onsuccess = () => {
      resolve(r.result);
    };
    r.onerror = () => {
      reject(r.error ?? new Error('IndexedDB request failed'));
    };
  });
}

/** Stores a 1 MiB blob in IndexedDB and reads it back: notebook media will live there. */
async function blobRoundTrip(): Promise<{ ok: boolean; writeMs: number; readMs: number }> {
  const open = indexedDB.open('stezhka-spike', 1);
  open.onupgradeneeded = () => {
    open.result.createObjectStore('blobs');
  };
  const db = await request(open);
  try {
    const bytes = crypto.getRandomValues(new Uint8Array(BLOB_BYTES / 16)).buffer;
    const blob = new Blob(
      Array.from({ length: 16 }, () => bytes),
      { type: 'audio/wav' },
    );
    let started = performance.now();
    await request(db.transaction('blobs', 'readwrite').objectStore('blobs').put(blob, 'test'));
    const writeMs = performance.now() - started;
    started = performance.now();
    const back: unknown = await request(db.transaction('blobs').objectStore('blobs').get('test'));
    const readMs = performance.now() - started;
    const ok = back instanceof Blob && back.size === BLOB_BYTES;
    await request(db.transaction('blobs', 'readwrite').objectStore('blobs').delete('test'));
    return { ok, writeMs: round(writeMs), readMs: round(readMs) };
  } finally {
    db.close();
  }
}

async function snapshot() {
  const estimate = await navigator.storage.estimate();
  let modelCached: boolean | string = 'no manifest';
  try {
    const manifest = await loadManifest();
    modelCached = await isCached(manifest.birdnet.model);
  } catch {
    // No models on this deployment: reported as such
  }
  return {
    persisted: await navigator.storage.persisted(),
    quotaMb: round((estimate.quota ?? 0) / 1e6),
    usageMb: round((estimate.usage ?? 0) / 1e6),
    caches: await caches.keys(),
    birdnetModelCached: modelCached,
  };
}

/**
 * Spike C: will the notebook survive? Persistent storage, quota, IndexedDB blobs and the
 * model cache, installed and not, on iOS and Android.
 */
export function StorageSpike() {
  const [state, setState] = useState<Awaited<ReturnType<typeof snapshot>> | null>(null);
  const [persistResult, setPersistResult] = useState<boolean | null>(null);
  const [blob, setBlob] = useState<Awaited<ReturnType<typeof blobRoundTrip>> | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = () => {
    snapshot().then(setState, (e: unknown) => {
      setError(String(e));
    });
  };
  useEffect(refresh, []);

  return (
    <section>
      <h2>Spike C: storage</h2>
      <p className="muted">
        Run once in the browser tab and once from the home-screen app. Run Spike B first to see
        whether the model stays cached.
      </p>
      <div className="actions">
        <button
          type="button"
          onClick={() => {
            void navigator.storage.persist().then((granted) => {
              setPersistResult(granted);
              refresh();
            });
          }}
        >
          Ask for persistent storage
        </button>
        <button
          type="button"
          onClick={() => {
            blobRoundTrip().then(setBlob, (e: unknown) => {
              setError(String(e));
            });
          }}
        >
          Test a 1 MiB blob in IndexedDB
        </button>
      </div>
      {error && <p className="error">{error}</p>}
      <Report
        data={{
          spike: 'C: storage',
          environment: environment(),
          ...state,
          persistRequestGranted: persistResult,
          indexedDbBlob: blob,
        }}
      />
    </section>
  );
}
