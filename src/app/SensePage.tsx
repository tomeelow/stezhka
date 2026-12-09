import { useT } from '../i18n/useT';
import { InkLine, Wash } from '../ui/draw/Drawn';
import { Icon } from '../ui/icons';
import { SENSES } from './Home';
import { href } from './route';

type Sense = (typeof SENSES)[number];

/** A sense's page until its phase lands: the way in exists, the sense doesn't yet. */
export function SensePage({ sense }: { sense: Sense }) {
  const t = useT();
  return (
    <main className="page">
      <a className="text-link small" href={href('home')}>
        ← {t('nav.back')}
      </a>
      <header className="page-head">
        <span className="sense-mark">
          <Wash seed={`sense-wash-${sense.route}`} kind={sense.kind} />
          <Icon name={sense.icon} size={34} />
        </span>
        <h1>{t(`sense.${sense.route}`)}</h1>
        <p className="faded">{t(`sense.${sense.route}.hint`)}</p>
      </header>
      <InkLine seed={`sense-line-${sense.route}`} draw />
      <p className="hand">{t('sense.comingSoon')}</p>
    </main>
  );
}
