import { formatDiaryDate, formatDiaryTime } from '../i18n/dates';
import { useLocale } from '../i18n/I18nProvider';
import { useT } from '../i18n/useT';
import { leadingTaxonId, type Observation } from '../notebook/observation';
import { speciesById, speciesName } from '../pack/pack';
import { Frame } from '../ui/draw/Drawn';
import { Icon } from '../ui/icons';
import { SENSES } from './Home';
import { findHref } from './route';

/** Finds as pages of the journal: unconfirmed ones keep a dashed outline. */
export function FindList({ finds }: { finds: readonly Observation[] }) {
  const t = useT();
  const { locale } = useLocale();
  return (
    <ul className="finds">
      {finds.map((find) => {
        const sense = SENSES.find((s) => s.kind === find.kind);
        const taxonId = leadingTaxonId(find);
        const species = taxonId === null ? null : speciesById(taxonId);
        return (
          <li key={find.id}>
            <a className={`find framed swatch-${find.kind}`} href={findHref(find.id)}>
              <Frame seed={`find-${find.id}`} dashed={find.confirmedTaxonId === null} />
              <Icon name={sense?.icon ?? 'notebook'} size={30} />
              <span className="find-name">
                <span>{species ? speciesName(species, locale) : t('find.unknown')}</span>
                {species ? <span className="latin small">{species.latin}</span> : null}
                {find.note === null ? null : <span className="small faded">{find.note}</span>}
              </span>
              <span className="hand find-when">
                <span>{formatDiaryDate(find.observedAt, find.timeZone, locale)}</span>
                <span>
                  {t(`find.how.${find.kind}`)} ·{' '}
                  {formatDiaryTime(find.observedAt, find.timeZone, locale)}
                </span>
              </span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
