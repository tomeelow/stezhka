import { useT } from '../i18n/useT';
import { allFinds } from '../notebook/queries';
import { useLive } from '../notebook/useLive';
import { InkLine } from '../ui/draw/Drawn';
import { FindList } from './FindList';
import { href } from './route';

/** Every find, newest first: the field journal. */
export function Journal() {
  const t = useT();
  const finds = useLive(allFinds);
  return (
    <main className="page">
      <a className="text-link small" href={href('home')}>
        ← {t('nav.back')}
      </a>
      <header className="page-head">
        <h1>{t('journal.title')}</h1>
        {finds === undefined ? null : (
          <p className="hand">{t('journal.count', { count: finds.length })}</p>
        )}
      </header>
      <InkLine seed="journal-line" />
      {finds === undefined ? null : finds.length === 0 ? (
        <p className="faded">{t('home.empty')}</p>
      ) : (
        <FindList finds={finds} />
      )}
    </main>
  );
}
