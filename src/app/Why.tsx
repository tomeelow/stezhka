import { useLocale } from '../i18n/I18nProvider';
import { useT } from '../i18n/useT';
import { wholePercents } from '../identify/decide';
import type { Media, Observation } from '../notebook/observation';
import { speciesById, speciesName } from '../pack/pack';
import { EvidenceView } from './EvidenceView';

/**
 * The identification as it was made: each candidate with its share and the clues behind
 * it, each clue beside the evidence it came from; or "I don't know" with what would help.
 */
export function Why({ find, media }: { find: Observation; media: readonly Media[] }) {
  const t = useT();
  const { locale } = useLocale();
  const identification = find.identification;

  if (identification.status === 'unknown') {
    return (
      <section className="section" aria-labelledby="why">
        <h2 id="why">{t('find.dontKnow')}</h2>
        {identification.whatWouldHelp.length === 0 ? null : (
          <>
            <h3>{t('find.wouldHelp')}</h3>
            <ul className="hints">
              {identification.whatWouldHelp.map((hint) => (
                <li key={hint.message}>{t(hint.message, hint.values)}</li>
              ))}
            </ul>
          </>
        )}
      </section>
    );
  }

  const percents = wholePercents(identification);
  return (
    <section className="section" aria-labelledby="why">
      <h2 id="why">{t('find.why')}</h2>
      <ol className="candidates">
        {identification.candidates.map((candidate, i) => {
          const species = speciesById(candidate.taxonId);
          const percent = percents[i] ?? 0;
          return (
            <li key={candidate.taxonId} className={i === 0 ? 'candidate leading' : 'candidate'}>
              <span className="candidate-head">
                <span className="candidate-name">
                  {species ? speciesName(species, locale) : candidate.taxonId}
                </span>
                <span className="hand">{t('find.share', { percent })}</span>
              </span>
              <span className={`share swatch-${find.kind}`} aria-hidden="true">
                <span style={{ width: `${String(percent)}%` }} />
              </span>
              <ul className="clues">
                {candidate.clues.map((clue, j) => (
                  <li key={j}>
                    <span>{t(clue.message, clue.values)}</span>
                    <EvidenceView reference={clue.evidence} find={find} media={media} />
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
        <li className="candidate something-else">
          <span className="candidate-head">
            <span className="candidate-name">{t('find.somethingElse')}</span>
            <span className="hand">{t('find.share', { percent: percents.at(-1) ?? 0 })}</span>
          </span>
        </li>
      </ol>
    </section>
  );
}
