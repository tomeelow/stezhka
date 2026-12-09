import { useRegisterSW } from 'virtual:pwa-register/react';
import { useT } from '../i18n/useT';

/** A new version waits until the user says so: reloading mid-recording would lose it. */
export function UpdatePrompt() {
  const t = useT();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div className="update" role="status">
      <span>{t('update.ready')}</span>
      <button type="button" onClick={() => void updateServiceWorker(true)}>
        {t('update.reload')}
      </button>
    </div>
  );
}
