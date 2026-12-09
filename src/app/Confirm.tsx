import { useId, useMemo, useState } from 'react';
import { useLocale } from '../i18n/I18nProvider';
import { useT } from '../i18n/useT';
import { lightTap } from '../notebook/device';
import { notebook } from '../notebook/db';
import { confirmSpecies } from '../notebook/finds';
import { leadingTaxonId, type Observation } from '../notebook/observation';
import { PACK, speciesById, speciesName } from '../pack/pack';
import type { Species } from '../pack/schema';
import { DrawnButton } from '../ui/draw/Drawn';
import { SENSES } from './Home';

const MAX_RESULTS = 30;

/** Settling what a find was: confirm the leading candidate, pick another, or undo. */
export function Confirm({ find, onNewSpecies }: { find: Observation; onNewSpecies: () => void }) {
  const t = useT();
  const { locale } = useLocale();
  const [choosing, setChoosing] = useState(false);
  const leading = speciesById(leadingTaxonId(find) ?? '');

  const settle = async (taxonId: string | null) => {
    setChoosing(false);
    const { newToCollection } = await confirmSpecies(notebook, find.id, taxonId);
    if (taxonId !== null && newToCollection) {
      onNewSpecies();
      lightTap();
    }
  };

  return (
    <section className="section confirm" aria-label={t('find.choose')}>
      <p className="hand">
        {t(find.confirmedTaxonId === null ? 'find.unconfirmed' : 'find.confirmed')}
      </p>
      <div className="actions">
        {find.confirmedTaxonId === null && leading ? (
          <DrawnButton seed="confirm-yes" onClick={() => void settle(leading.id)}>
            {t('find.confirm', { name: speciesName(leading, locale) })}
          </DrawnButton>
        ) : null}
        {find.confirmedTaxonId === null ? null : (
          <DrawnButton seed="confirm-undo" onClick={() => void settle(null)}>
            {t('find.unconfirm')}
          </DrawnButton>
        )}
        <DrawnButton
          seed="confirm-change"
          aria-expanded={choosing}
          onClick={() => {
            setChoosing(!choosing);
          }}
        >
          {t(choosing ? 'find.cancel' : 'find.change')}
        </DrawnButton>
      </div>
      {choosing ? <Chooser find={find} onChoose={(id) => void settle(id)} /> : null}
    </section>
  );
}

/** The candidates first, then every species of the pack this sense can find, by name */
function Chooser({ find, onChoose }: { find: Observation; onChoose: (taxonId: string) => void }) {
  const t = useT();
  const { locale } = useLocale();
  const inputId = useId();
  const [query, setQuery] = useState('');
  const sense = SENSES.find((s) => s.kind === find.kind)?.route;

  const options = useMemo(() => {
    const candidates =
      find.identification.status === 'candidates'
        ? find.identification.candidates.flatMap((c) => speciesById(c.taxonId) ?? [])
        : [];
    const rest = PACK.species
      .filter((s) => sense !== undefined && s.findBy.includes(sense) && !candidates.includes(s))
      .toSorted((a, b) => speciesName(a, locale).localeCompare(speciesName(b, locale), locale));
    const wanted = query.trim().toLocaleLowerCase(locale);
    const matches = (s: Species) =>
      wanted === '' ||
      speciesName(s, locale).toLocaleLowerCase(locale).includes(wanted) ||
      s.latin.toLowerCase().includes(wanted);
    return [...candidates, ...rest].filter(matches).slice(0, MAX_RESULTS);
  }, [find, sense, query, locale]);

  return (
    <div className="chooser">
      <label htmlFor={inputId}>{t('find.search')}</label>
      <input
        id={inputId}
        type="search"
        value={query}
        autoComplete="off"
        onChange={(event) => {
          setQuery(event.target.value);
        }}
      />
      {options.length === 0 ? (
        <p className="faded">{t('find.noMatch')}</p>
      ) : (
        <ul className="choices">
          {options.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                className="choice"
                onClick={() => {
                  onChoose(s.id);
                }}
              >
                <span>{speciesName(s, locale)}</span>
                <span className="latin small">{s.latin}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
