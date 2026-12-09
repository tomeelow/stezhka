import { formatDiaryTime } from '../i18n/dates';
import { useLocale } from '../i18n/I18nProvider';
import { useT } from '../i18n/useT';
import { leadingTaxonId } from '../notebook/observation';
import { speciesById, speciesName } from '../pack/pack';
import { recentFinds } from '../notebook/queries';
import { useLive } from '../notebook/useLive';
import { Icon } from '../ui/icons';
import { SENSES } from './Home';

export function RecentFinds() {
  const t = useT();
  const { locale } = useLocale();
  const finds = useLive(recentFinds);
  if (finds === undefined) return null;
  if (finds.length === 0) return <p className="faded">{t('home.empty')}</p>;

  return (
    <ul className="finds">
      {finds.map((find) => {
        const sense = SENSES.find((s) => s.kind === find.kind);
        const taxonId = leadingTaxonId(find);
        const species = taxonId === null ? null : speciesById(taxonId);
        return (
          <li key={find.id} className={`find swatch-${find.kind}`}>
            <Icon name={sense?.icon ?? 'notebook'} size={30} />
            <span className="find-name">
              <span>{species ? speciesName(species, locale) : t('find.unknown')}</span>
              {species ? <span className="latin small">{species.latin}</span> : null}
              {find.note === null ? null : <span className="small faded">{find.note}</span>}
            </span>
            <span className="hand">
              {t(`find.how.${find.kind}`)} ·{' '}
              {formatDiaryTime(find.observedAt, find.timeZone, locale)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
