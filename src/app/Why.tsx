import { useLocale } from '../i18n/I18nProvider';
import { useT } from '../i18n/useT';
import { wholePercents } from '../identify/decide';
import type { Candidate, Clue } from '../identify/types';
import type { Media, Observation } from '../notebook/observation';
import { speciesById, speciesName } from '../pack/pack';
import { EvidenceView, Recorded, UnpointedPhotos } from './EvidenceView';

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
        <Recorded find={find} media={media} />
      </section>
    );
  }

  const percents = wholePercents(identification);
  const shared = sharedClues(identification.candidates);
  const pointed = new Set(
    identification.candidates.flatMap((c) =>
      c.clues.flatMap((clue) => (clue.evidence.type === 'prior' ? [] : [clue.evidence.evidenceId])),
    ),
  );
  return (
    <section className="section" aria-labelledby="why">
      <h2 id="why">{t('find.why')}</h2>
      <UnpointedPhotos find={find} media={media} pointed={pointed} />
      {shared.size === 0 ? null : (
        <>
          <h3>{t('find.measured')}</h3>
          <ul className="clues">
            {[...shared.values()].map((clue, j) => (
              <li key={j}>
                <span>{t(clue.message, clue.values)}</span>
                <EvidenceView reference={clue.evidence} find={find} media={media} />
              </li>
            ))}
          </ul>
        </>
      )}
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
                {candidate.clues
                  .filter((clue) => !shared.has(clueKey(clue)))
                  .map((clue, j) => (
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

const clueKey = (clue: Clue) => JSON.stringify([clue.message, clue.values, clue.evidence]);

/**
 * What was measured in the evidence itself, the same for every candidate (a song's band,
 * its phrases): shown once, above the candidates, instead of under each.
 */
function sharedClues(candidates: readonly Candidate[]): Map<string, Clue> {
  const [first, ...rest] = candidates;
  if (!first || rest.length === 0) return new Map();
  const shared = new Map<string, Clue>();
  for (const clue of first.clues) {
    if (clue.evidence.type === 'prior') continue;
    const key = clueKey(clue);
    if (rest.every((c) => c.clues.some((other) => clueKey(other) === key))) shared.set(key, clue);
  }
  return shared;
}
