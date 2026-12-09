import { useRegisterSW } from 'virtual:pwa-register/react';
import { useT } from '../i18n/useT';
import { DrawnButton, Frame } from '../ui/draw/Drawn';

/** A new version waits until the user says so: reloading mid-recording would lose it. */
export function UpdatePrompt() {
  const t = useT();
  const {
    needRefresh: [needRefresh],
    updateServiceWorker,
  } = useRegisterSW();
  if (!needRefresh) return null;
  return (
    <div className="update framed" role="status">
      <Frame seed="update-prompt" />
      <span>{t('update.ready')}</span>
      <DrawnButton seed="update-reload" onClick={() => void updateServiceWorker(true)}>
        {t('update.reload')}
      </DrawnButton>
    </div>
  );
}
