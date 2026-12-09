import { useEffect, useState } from 'react';
import { useT } from '../i18n/useT';
import {
  dismissNudge,
  installPrompt,
  isInstalled,
  isIos,
  nudgeDismissed,
  onInstallPrompt,
} from '../notebook/device';
import { DrawnButton, Wash } from '../ui/draw/Drawn';

/** A gentle note, once, until the app is installed or the user says "not now". */
export function InstallNudge() {
  const t = useT();
  const [hidden, setHidden] = useState(() => isInstalled() || nudgeDismissed());
  const [prompt, setPrompt] = useState(installPrompt);
  useEffect(
    () =>
      onInstallPrompt(() => {
        setPrompt(installPrompt());
      }),
    [],
  );

  if (hidden || (!prompt && !isIos())) return null;

  const close = () => {
    dismissNudge();
    setHidden(true);
  };

  return (
    <aside className="today">
      <Wash seed="install-nudge" kind="note" />
      <p className="hand">{t('install.note')}</p>
      {prompt ? null : <p className="small">{t('install.ios')}</p>}
      <div className="language-switch">
        {prompt ? (
          <DrawnButton
            seed="install-yes"
            onClick={() => {
              void prompt.prompt().then(close);
            }}
          >
            {t('install.button')}
          </DrawnButton>
        ) : null}
        <DrawnButton seed="install-no" onClick={close}>
          {t('install.dismiss')}
        </DrawnButton>
      </div>
    </aside>
  );
}
