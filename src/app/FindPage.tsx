import { useId, useMemo, useState } from 'react';
import { formatDiaryDate, formatDiaryTime } from '../i18n/dates';
import { intlTag } from '../i18n/locale';
import { useLocale } from '../i18n/I18nProvider';
import { useT } from '../i18n/useT';
import { notebook } from '../notebook/db';
import { setNote, setPlaceName } from '../notebook/finds';
import { leadingTaxonId, type Observation } from '../notebook/observation';
import { coarsePlace } from '../notebook/place';
import { setStatus } from '../notebook/queue';
import { runQueue } from '../snap/queue-runner';
import { findById, mediaOf } from '../notebook/queries';
import { useLive } from '../notebook/useLive';
import { speciesById, speciesName } from '../pack/pack';
import { SketchImage } from '../pack/SketchImage';
import { DrawnButton, Frame, InkLine } from '../ui/draw/Drawn';
import { Confirm } from './Confirm';
import { Recognise } from './Recognise';
import { href } from './route';
import { Why } from './Why';

/** One find as a page of the field journal. */
export function FindPage({ id }: { id: string }) {
  const t = useT();
  const { locale } = useLocale();
  const find = useLive(useMemo(() => () => findById(id), [id]));
  const media = useLive(useMemo(() => () => mediaOf(id), [id]));
  const [isNew, setIsNew] = useState(false);

  const back = (
    <a className="text-link small" href={href('journal')}>
      ← {t('journal.title')}
    </a>
  );
  if (find === undefined) return <main className="page">{back}</main>;
  if (find === null) {
    return (
      <main className="page">
        {back}
        <p>{t('find.missing')}</p>
      </main>
    );
  }

  const taxonId = leadingTaxonId(find);
  const species = taxonId === null ? null : speciesById(taxonId);
  const unconfirmed = find.confirmedTaxonId === null;

  return (
    <main className="page find-page">
      {back}
      {isNew ? (
        <p className="new-species hand" role="status">
          {t('find.new')}
          <InkLine seed={`new-line-${find.id}`} draw />
        </p>
      ) : null}

      <figure className={`find-sketch framed swatch-${find.kind}`}>
        <Frame seed={`sketch-${find.id}`} dashed={unconfirmed} />
        {species ? <SketchImage sketch={species.sketch} size={128} /> : null}
      </figure>

      <header className="page-head">
        <h1>{species ? speciesName(species, locale) : t('find.unknown')}</h1>
        {species ? <p className="latin">{species.latin}</p> : null}
        <p className="hand">
          {formatDiaryDate(find.observedAt, find.timeZone, locale)} ·{' '}
          {formatDiaryTime(find.observedAt, find.timeZone, locale)} · <PlaceLine find={find} />
        </p>
      </header>

      <PendingNote id={find.id} />
      <Why find={find} media={media ?? []} />
      <Confirm
        find={find}
        onNewSpecies={() => {
          setIsNew(true);
        }}
      />
      <MarginField
        key={`note-${find.id}`}
        label={t('find.note')}
        placeholder={t('find.notePlaceholder')}
        value={find.note}
        multiline
        onSave={(text) => setNote(notebook, find.id, text)}
      />
      <MarginField
        key={`place-${find.id}`}
        label={t('find.placeName')}
        value={find.placeName}
        onSave={(text) => setPlaceName(notebook, find.id, text)}
      />
      {species ? <Recognise species={species} kind={find.kind} /> : null}
    </main>
  );
}

/** While Pl@ntNet hasn't looked at the photo yet: why, and a way to try again */
function PendingNote({ id }: { id: string }) {
  const t = useT();
  const pending = useLive(
    useMemo(() => async () => (await notebook.pending.get(id)) ?? null, [id]),
  );
  if (!pending) return null;
  const status = pending.status === 'offline' ? 'waiting' : pending.status;
  return (
    <p className="pending-note hand" role="status">
      <span>{t(`pending.${status}`)}</span>
      {status === 'asking' ? null : (
        <DrawnButton
          seed={`retry-${id}`}
          onClick={() => {
            void setStatus(notebook, id, 'waiting').then(() => runQueue());
          }}
        >
          {t('pending.retry')}
        </DrawnButton>
      )}
    </p>
  );
}

/** The user's name for the place, else the coarse area: exact coordinates stay unseen */
function PlaceLine({ find }: { find: Observation }) {
  const t = useT();
  const { locale } = useLocale();
  if (find.placeName !== null) return <span>{find.placeName}</span>;
  if (find.place === null) return <span>{t('find.noPlace')}</span>;
  const { lat, lon } = coarsePlace(find.place);
  const degrees = new Intl.NumberFormat(intlTag[locale], {
    style: 'unit',
    unit: 'degree',
    unitDisplay: 'narrow',
    maximumFractionDigits: 2,
  });
  return (
    <span>
      {t('find.near', {
        lat: `${degrees.format(Math.abs(lat))} ${t(lat >= 0 ? 'compass.n' : 'compass.s')}`,
        lon: `${degrees.format(Math.abs(lon))} ${t(lon >= 0 ? 'compass.e' : 'compass.w')}`,
      })}
    </span>
  );
}

/** A line or two written in the margin, in the hand font, saved when the user says so */
function MarginField({
  label,
  placeholder,
  value,
  multiline = false,
  onSave,
}: {
  label: string;
  placeholder?: string;
  value: string | null;
  multiline?: boolean;
  onSave: (text: string) => Promise<void>;
}) {
  const t = useT();
  const id = useId();
  const [draft, setDraft] = useState(value ?? '');
  const [saved, setSaved] = useState(false);
  const change = (text: string) => {
    setDraft(text);
    setSaved(false);
  };
  const props = {
    id,
    className: 'margin-input',
    value: draft,
    placeholder,
    maxLength: 500,
  };
  return (
    <div className="section margin-field">
      <label htmlFor={id} className="small faded">
        {label}
      </label>
      {multiline ? (
        <textarea
          {...props}
          rows={2}
          onChange={(event) => {
            change(event.target.value);
          }}
        />
      ) : (
        <input
          {...props}
          type="text"
          onChange={(event) => {
            change(event.target.value);
          }}
        />
      )}
      <span className="actions">
        <DrawnButton
          seed={`save-${id}`}
          disabled={draft === (value ?? '')}
          onClick={() =>
            void onSave(draft).then(() => {
              setSaved(true);
            })
          }
        >
          {t('find.save')}
        </DrawnButton>
        {saved ? (
          <span className="hand" role="status">
            {t('find.saved')}
          </span>
        ) : null}
      </span>
    </div>
  );
}
