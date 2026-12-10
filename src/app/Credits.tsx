import { LICENCES_FILE } from '../config/offline';
import { useLocale } from '../i18n/I18nProvider';
import { useT } from '../i18n/useT';
import { PACK } from '../pack/pack';
import { TRACK_TABLE } from '../tracks/table';
import type { Source } from '../pack/schema';
import { InkLine } from '../ui/draw/Drawn';
import { href } from './route';

/** What ships with the app itself, beside the pack's own sources. */
const APP_SOURCES: Source[] = [
  {
    id: 'birdnet',
    title: 'BirdNET+ V3.0 and Geomodel V4.0',
    url: 'https://github.com/birdnet-team',
    licence: 'Apache-2.0, with the BirdNET acceptable use policy',
    attribution:
      'K. Lisa Yang Center for Conservation Bioacoustics and Chemnitz University of Technology. Neither endorses Stezhka.',
  },
  {
    id: 'plantnet',
    title: 'Pl@ntNet identification API',
    url: 'https://my.plantnet.org/',
    licence: 'Pl@ntNet API terms of use, through your own key',
    attribution: 'Pl@ntNet, a project of Cirad, INRAE, Inria and IRD. It does not endorse Stezhka.',
  },
  ...[
    ['fraunces', 'Fraunces', 'Undercase Type, Phaedra Charles, Flavia Zimbardi'],
    ['literata', 'Literata', 'TypeTogether'],
    ['inter', 'Inter', 'Rasmus Andersson'],
    ['caveat', 'Caveat', 'Impallari Type'],
  ].map(([id = '', title = '', attribution = '']) => ({
    id,
    title,
    url: `https://fontsource.org/fonts/${id}`,
    licence: 'SIL Open Font License 1.1',
    attribution,
  })),
];

/** Generated from the pack's and the track table's sources: adding one adds it here. */
export function Credits() {
  const t = useT();
  const { locale } = useLocale();
  const count = (group: string) => PACK.species.filter((s) => s.group === group).length;
  return (
    <main className="page">
      <a className="text-link small" href={href('home')}>
        ← {t('nav.back')}
      </a>
      <h1>{t('credits.title')}</h1>
      <p>{t('credits.intro')}</p>

      <section className="section" aria-labelledby="credits-pack">
        <h2 id="credits-pack">{t('credits.pack', { version: PACK.version })}</h2>
        <p className="small faded">
          {t('credits.packSummary', {
            birds: count('bird'),
            mammals: count('mammal'),
            trees: count('tree'),
            shrubs: count('shrub'),
            flowers: count('wildflower'),
            region: PACK.region.name[locale],
          })}
        </p>
        <InkLine seed="credits-pack" />
        <SourceList sources={PACK.sources} />
      </section>

      <section className="section" aria-labelledby="credits-tracks">
        <h2 id="credits-tracks">{t('credits.tracks', { edition: TRACK_TABLE.edition })}</h2>
        <p className="small faded">
          {t('credits.tracksSummary', { count: TRACK_TABLE.prints.length })}
        </p>
        <InkLine seed="credits-tracks" />
        <SourceList sources={TRACK_TABLE.sources} />
      </section>

      <section className="section" aria-labelledby="credits-app">
        <h2 id="credits-app">{t('credits.app')}</h2>
        <InkLine seed="credits-app" />
        <SourceList sources={APP_SOURCES} />
        <a className="text-link" href={`${import.meta.env.BASE_URL}${LICENCES_FILE}`}>
          {t('credits.code')}
        </a>
      </section>
    </main>
  );
}

function SourceList({ sources }: { sources: Source[] }) {
  const t = useT();
  return (
    <ul className="credits">
      {sources.map((source) => (
        <li key={source.id}>
          <a className="text-link" href={source.url} rel="noreferrer" target="_blank">
            {source.title}
          </a>
          <p className="small">{source.attribution}</p>
          <p className="small faded">{t('credits.licence', { licence: source.licence })}</p>
        </li>
      ))}
    </ul>
  );
}
