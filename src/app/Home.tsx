import { formatDiaryDate } from '../i18n/dates';
import { useLocale } from '../i18n/I18nProvider';
import { LanguageSwitch } from '../i18n/LanguageSwitch';
import { useT } from '../i18n/useT';
import { Frame, InkLine, Wash } from '../ui/draw/Drawn';
import { Icon, type IconName } from '../ui/icons';
import type { DiscoveryKind } from '../ui/tokens';
import { InstallNudge } from './InstallNudge';
import { RecentFinds } from './RecentFinds';
import { href } from './route';

export const SENSES = [
  { route: 'listen', kind: 'bird', icon: 'bird' },
  { route: 'snap', kind: 'plant', icon: 'leaf' },
  { route: 'tracks', kind: 'track', icon: 'paw' },
] as const satisfies readonly { route: string; kind: DiscoveryKind; icon: IconName }[];

// Outside JSX: jsx-a11y can't resolve `import.meta` in a prop, and warns on every lint
const SPIKES_HREF = `${import.meta.env.BASE_URL}spikes/`;

export function Home() {
  const t = useT();
  const { locale } = useLocale();
  const today = formatDiaryDate(
    new Date().toISOString(),
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    locale,
  );

  return (
    <main className="page">
      <header className="page-head">
        <p className="hand">{today}</p>
        <h1>{t('home.title')}</h1>
      </header>

      <InstallNudge />

      <nav aria-label={t('home.senses')}>
        <ul className="senses">
          {SENSES.map(({ route, kind, icon }) => (
            <li key={route} className="sense-item">
              <a className="sense framed" href={href(route)}>
                <Frame seed={`sense-${route}`} />
                <span className="sense-mark">
                  <Wash seed={`sense-wash-${route}`} kind={kind} />
                  <Icon name={icon} size={34} />
                </span>
                <span className="page-head">
                  <span className="sense-name">{t(`sense.${route}`)}</span>
                  <span className="sense-hint">{t(`sense.${route}.hint`)}</span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <section className="section" aria-labelledby="recent">
        <h2 id="recent">{t('home.recent')}</h2>
        <InkLine seed="home-recent" />
        <RecentFinds />
        <a className="text-link small" href={href('journal')}>
          {t('home.journal')} →
        </a>
      </section>

      <footer className="page-foot">
        <LanguageSwitch />
        <span>
          <a className="text-link small" href={href('backup')}>
            {t('home.backup')}
          </a>
          {' · '}
          <a className="text-link small" href={href('credits')}>
            {t('home.credits')}
          </a>
          {' · '}
          <a className="text-link small" href={href('specimen')}>
            {t('nav.specimen')}
          </a>
          {' · '}
          <a className="text-link small" href={SPIKES_HREF}>
            {t('nav.spikes')}
          </a>
        </span>
      </footer>
    </main>
  );
}
