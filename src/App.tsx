import { LanguageSwitch } from './i18n/LanguageSwitch';
import { useT } from './i18n/useT';
import { UpdatePrompt } from './pwa/UpdatePrompt';

export function App() {
  const t = useT();
  return (
    <main>
      <h1>{t('app.name')}</h1>
      <p>{t('app.tagline')}</p>
      <LanguageSwitch />
      <p>
        <a href={`${import.meta.env.BASE_URL}spikes/`}>Phase 0 spikes</a>
      </p>
      <UpdatePrompt />
    </main>
  );
}
