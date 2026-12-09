import { intlTag } from '../i18n/locale';
import { useLocale } from '../i18n/I18nProvider';
import { useT } from '../i18n/useT';
import type { Species } from '../pack/schema';
import { monthlyPresence, monthsAround } from '../pack/season';
import type { DiscoveryKind } from '../ui/tokens';

/**
 * What the field guide says about the species, set apart from "why we think so": it is never
 * a reason for this identification.
 */
export function Recognise({ species, kind }: { species: Species; kind: DiscoveryKind }) {
  const t = useT();
  const { locale } = useLocale();
  const habitats = new Intl.ListFormat(intlTag[locale], { type: 'conjunction' }).format(
    species.habitats.map((h) => t(`habitat.${h}`)),
  );
  return (
    <section className="section guide" aria-labelledby="recognise">
      <h2 id="recognise">{t('find.recognise')}</h2>
      <p className="small faded">{t('find.recogniseNote')}</p>
      {species.winter ? (
        <dl className="guide-facts">
          <dt>{t('find.bark')}</dt>
          <dd>{species.winter.bark[locale]}</dd>
          <dt>{t('find.buds')}</dt>
          <dd>{species.winter.buds[locale]}</dd>
        </dl>
      ) : (
        <p className="faded">{t('find.guideMissing')}</p>
      )}
      {species.habitats.length === 0 ? null : <p>{t('find.habitats', { habitats })}</p>}
      <SeasonStrip species={species} kind={kind} />
    </section>
  );
}

function SeasonStrip({ species, kind }: { species: Species; kind: DiscoveryKind }) {
  const t = useT();
  const { locale } = useLocale();
  const monthly = monthlyPresence(species);
  const best = Math.max(...monthly, 0.001);
  const around = monthsAround(species);
  const monthName = (month: number, style: 'long' | 'narrow') =>
    new Intl.DateTimeFormat(intlTag[locale], { month: style, timeZone: 'UTC' }).format(
      new Date(Date.UTC(2027, month, 15)),
    );
  const label =
    around.length === 12
      ? t('find.allYear')
      : t('find.seasonLabel', {
          months: new Intl.ListFormat(intlTag[locale], { type: 'conjunction' }).format(
            around.map((m) => monthName(m, 'long')),
          ),
        });
  return (
    <figure className="season">
      <div className={`season-bars swatch-${kind}`} role="img" aria-label={label}>
        {monthly.map((p, month) => (
          <span key={month} className="season-month">
            <span
              className="season-bar"
              style={{ height: `${String(Math.round((p / best) * 100))}%` }}
            />
            <span className="season-letter" aria-hidden="true">
              {monthName(month, 'narrow')}
            </span>
          </span>
        ))}
      </div>
      <figcaption className="hand">{label}</figcaption>
    </figure>
  );
}
