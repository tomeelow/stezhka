import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/useT';
import {
  backupFileName,
  exportNotebook,
  importNotebook,
  type ImportResult,
} from '../notebook/backup';
import { notebook } from '../notebook/db';
import { requestPersistence, storageStatus } from '../notebook/device';
import { findCount } from '../notebook/queries';
import { useLive } from '../notebook/useLive';
import { DrawnButton, InkLine } from '../ui/draw/Drawn';
import { href } from './route';

export function Backup() {
  const t = useT();
  const count = useLive(findCount);
  const [persisted, setPersisted] = useState<boolean | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    void storageStatus().then((status) => {
      setPersisted(status.persisted);
    });
  }, []);

  const keep = async () => {
    setPersisted(await requestPersistence());
  };

  const save = async () => {
    const url = URL.createObjectURL(await exportNotebook(notebook));
    const link = document.createElement('a');
    link.href = url;
    link.download = backupFileName();
    link.click();
    // Give the browser a moment to start the download before the URL goes
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 10_000);
  };

  const restore = async (file: File) => {
    const outcome = await importNotebook(notebook, file);
    setResult(outcome);
    if (outcome.ok) await keep();
  };

  return (
    <main className="page">
      <a className="text-link small" href={href('home')}>
        ← {t('nav.back')}
      </a>
      <h1>{t('backup.title')}</h1>
      <p>{t('backup.intro')}</p>
      {count === undefined ? null : <p className="hand">{t('backup.count', { count })}</p>}
      <InkLine seed="backup-line" />

      {persisted === null ? null : (
        <section className="section">
          <p className={persisted ? undefined : 'faded'}>
            {t(persisted ? 'backup.persisted' : 'backup.notPersisted')}
          </p>
          {persisted ? null : (
            <DrawnButton seed="backup-persist" onClick={() => void keep()}>
              {t('backup.persist')}
            </DrawnButton>
          )}
        </section>
      )}

      <DrawnButton seed="backup-export" onClick={() => void save()}>
        {t('backup.export')}
      </DrawnButton>

      <DrawnButton seed="backup-import" onClick={() => fileInput.current?.click()}>
        {t('backup.import')}
      </DrawnButton>
      <input
        ref={fileInput}
        type="file"
        accept="application/json,.json"
        hidden
        aria-label={t('backup.import')}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) void restore(file);
        }}
      />

      {result === null ? null : (
        <p role="status" className="hand">
          {result.ok
            ? [
                t('backup.imported', { count: result.added }),
                result.kept > 0 ? t('backup.kept', { count: result.kept }) : '',
              ].join(' ')
            : t(result.reason === 'storageFailed' ? 'backup.storageFailed' : 'backup.notANotebook')}
        </p>
      )}
    </main>
  );
}
