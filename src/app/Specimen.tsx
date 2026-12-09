import { IntlProvider } from 'react-intl';
import { notebook } from '../notebook/db';
import { saveFind } from '../notebook/finds';
import { fixtureFind } from '../notebook/fixtures';
import { PACK } from '../pack/pack';
import { catalogues, intlTag, LOCALES, type Locale } from '../i18n/locale';
import { useT } from '../i18n/useT';
import { DrawnButton, Frame, GraphPaper, InkLine, Wash } from '../ui/draw/Drawn';
import { Icon, ICON_NAMES } from '../ui/icons';
import { SKETCHES } from '../pack/schema';
import { SketchImage } from '../pack/SketchImage';
import { findHref, href } from './route';
import { SENSES } from './Home';

// Latin names are data, not interface text: the same in every language.
const SAMPLE_LATIN = 'Parus major';

/** Every heading, face and drawn element in both languages, to check them side by side. */
export function Specimen() {
  const t = useT();
  return (
    <main className="page">
      <a className="text-link small" href={href('home')}>
        ← {t('nav.back')}
      </a>
      <h1>{t('specimen.title')}</h1>
      <SampleFind />
      {LOCALES.map((locale) => (
        <IntlProvider key={locale} locale={intlTag[locale]} messages={catalogues[locale]}>
          <SpecimenSheet locale={locale} />
        </IntlProvider>
      ))}
    </main>
  );
}

function SpecimenSheet({ locale }: { locale: Locale }) {
  const t = useT();
  return (
    <section className="specimen framed" lang={locale} aria-label={t('specimen.title')}>
      <Frame seed={`specimen-${locale}`} />
      <p className="small faded">{t('specimen.intro')}</p>
      <h1>{t('app.name')}</h1>
      <h2>{t('specimen.heading2')}</h2>
      <h3>{t('specimen.heading3')}</h3>
      <p>
        {t('specimen.body')} <span className="latin">{SAMPLE_LATIN}</span>
      </p>
      <p className="small">{t('specimen.pangram')}</p>
      <p className="hand">{t('specimen.note')}</p>

      <h3>{t('specimen.colours')}</h3>
      <ul className="swatches">
        {SENSES.map(({ kind, icon }) => (
          <li key={kind} className={`swatch swatch-${kind}`}>
            <span className="sense-mark">
              <Wash seed={`specimen-${locale}-${kind}`} kind={kind} />
              <Icon name={icon} />
            </span>
            <span className="small">{t(`kind.${kind}`)}</span>
          </li>
        ))}
      </ul>

      <h3>{t('specimen.drawn')}</h3>
      <DrawnButton seed={`specimen-button-${locale}`}>{t('specimen.button')}</DrawnButton>
      <InkLine seed={`specimen-ink-${locale}`} draw />
      <div className="framed specimen">
        <Frame seed={`specimen-dashed-${locale}`} dashed />
        <p className="hand">{t('specimen.notYet')}</p>
      </div>
      <InkLine seed={`specimen-dash-${locale}`} dashed />
      <GraphPaper />

      <h3>{t('specimen.sketches')}</h3>
      <ul className="sketches">
        {SKETCHES.map((sketch) => (
          <li key={sketch} className="swatch-track">
            <SketchImage sketch={sketch} />
          </li>
        ))}
      </ul>

      <h3>{t('specimen.icons')}</h3>
      <div className="icons">
        {ICON_NAMES.map((name) => (
          <Icon key={name} name={name} />
        ))}
      </div>
    </section>
  );
}

/** Saves the fixture great tit as a new find, so the journal can be tried before any sense */
function SampleFind() {
  const t = useT();
  const add = async () => {
    const { observation, media } = fixtureFind(crypto.randomUUID());
    await saveFind(
      notebook,
      { ...observation, observedAt: new Date().toISOString(), packVersion: PACK.version },
      [media],
    );
    location.hash = findHref(observation.id);
  };
  return (
    <DrawnButton seed="add-sample" onClick={() => void add()}>
      {t('specimen.addSample')}
    </DrawnButton>
  );
}
