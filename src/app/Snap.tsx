import { useId, useMemo, useRef, useState } from 'react';
import { plantnetKey, remainingToday, setPlantnetKey } from '../clients/plantnet';
import { SNAP } from '../config/snap';
import { useLocale } from '../i18n/I18nProvider';
import { useT } from '../i18n/useT';
import { log } from '../log';
import { notebook } from '../notebook/db';
import { saveFind } from '../notebook/finds';
import { enqueue } from '../notebook/queue';
import { KEY_GROUPS, type KeyAnswer, type KeyGroup, type KeyQuestion } from '../pack/schema';
import { speciesName } from '../pack/pack';
import { snapFind, type PhotoPart } from '../snap/find';
import { answerId, answersTo, keyEvidence, keyFit, type Answers } from '../snap/key';
import { preparePhoto } from '../snap/photo';
import { runQueue, PLANTS } from '../snap/queue-runner';
import { DrawnButton, InkLine, Wash } from '../ui/draw/Drawn';
import { Icon } from '../ui/icons';
import { findHref, href } from './route';

const PARTS: readonly PhotoPart[] = ['bark', 'bud', 'leaf', 'flower', 'fruit'];

/** Snap: photograph one part of a plant, answer what you can see, and save the page. */
export function Snap() {
  const t = useT();
  const [key, setKey] = useState(plantnetKey);
  const [part, setPart] = useState<PhotoPart>('bark');
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [answers, setAnswers] = useState<Answers>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const take = async (file: File) => {
    setProblem(null);
    try {
      const blob = await preparePhoto(file, SNAP);
      setPhoto((old) => {
        if (old) URL.revokeObjectURL(old.url);
        return { blob, url: URL.createObjectURL(blob) };
      });
    } catch (error) {
      log.warn('Snap could not read the photo', { error: String(error) });
      setProblem(t('snap.photoFailed'));
    }
  };

  const save = async () => {
    setSaving(true);
    setProblem(null);
    const { observation, media } = snapFind(
      photo ? { blob: photo.blob, part } : null,
      answers,
      new Date(),
    );
    try {
      await saveFind(notebook, observation, media);
      if (photo) await enqueue(notebook, observation.id);
    } catch (error) {
      setSaving(false);
      setProblem(t('snap.saveFailed', { reason: String(error) }));
      return;
    }
    if (photo) void runQueue();
    location.hash = findHref(observation.id);
  };

  const answered = keyEvidence(answers).length > 0;
  return (
    <main className="page snap">
      <a className="text-link small" href={href('home')}>
        ← {t('nav.back')}
      </a>
      <header className="page-head">
        <span className="sense-mark">
          <Wash seed="sense-wash-snap" kind="plant" />
          <Icon name="leaf" size={34} />
        </span>
        <h1>{t('sense.snap')}</h1>
        <p className="faded">{t('sense.snap.hint')}</p>
      </header>
      <InkLine seed="sense-line-snap" draw />

      <section className="section" aria-labelledby="snap-part">
        <h2 id="snap-part">{t('snap.organ')}</h2>
        <div className="button-row">
          {PARTS.map((p) => (
            <DrawnButton
              key={p}
              seed={`part-${p}`}
              aria-pressed={part === p}
              onClick={() => {
                setPart(p);
              }}
            >
              {t(`snap.part.${p}`)}
            </DrawnButton>
          ))}
        </div>
        <p className="hand">{t(`snap.guide.${part}`)}</p>
        <input
          ref={input}
          // Opened by the drawn button below, so the page shows no browser file control
          hidden
          type="file"
          accept="image/*"
          capture="environment"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) void take(file);
          }}
        />
        <DrawnButton seed="snap-take" onClick={() => input.current?.click()}>
          <Icon name="leaf" size={18} />
          {t(photo ? 'snap.retake' : 'snap.take')}
        </DrawnButton>
        {problem ? <p role="alert">{problem}</p> : null}
        {photo ? <img className="evidence-photo" src={photo.url} alt={t('snap.photoAlt')} /> : null}
      </section>

      <PlantKey answers={answers} part={part} onChange={setAnswers} />

      <section className="section" aria-label={t('snap.save')}>
        {photo && key ? <p className="small">{t('snap.sendNote')}</p> : null}
        {photo && key && !navigator.onLine ? (
          <p className="small">{t('snap.offlineNote')}</p>
        ) : null}
        {key ? null : <p className="small faded">{t('snap.noKeyNote')}</p>}
        <DrawnButton
          seed="snap-save"
          disabled={saving || (!photo && !answered)}
          onClick={() => void save()}
        >
          {t(photo && key ? 'snap.save' : 'snap.saveKeyOnly')}
        </DrawnButton>
      </section>

      <KeySettings saved={key} onChange={setKey} />
    </main>
  );
}

/** The key's group to open first for the part being photographed */
const GROUP_OF: Record<PhotoPart, KeyGroup> = {
  bark: 'winter',
  bud: 'winter',
  leaf: 'leaves',
  flower: 'flowers',
  fruit: 'leaves',
};

function PlantKey({
  answers,
  part,
  onChange,
}: {
  answers: Answers;
  part: PhotoPart;
  onChange: (a: Answers) => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  // Plants every answer fits: what the key alone says, before any photo is read
  const fitting = useMemo(
    () => PLANTS.filter((s) => keyFit(s, answers, SNAP).likelihood === 1),
    [answers],
  );
  const answered = keyEvidence(answers).length > 0;
  return (
    <section className="section plant-key" aria-labelledby="key-title">
      <h2 id="key-title">{t('key.title')}</h2>
      <p className="small faded">{t('key.intro')}</p>
      {(Object.keys(KEY_GROUPS) as KeyGroup[]).map((group) => (
        <details
          // Keyed by part too, so choosing another part opens its group afresh
          key={`${group}-${part}`}
          className="key-group"
          open={group === 'plant' || group === GROUP_OF[part]}
        >
          <summary>{t(`key.group.${group}`)}</summary>
          {KEY_GROUPS[group].map((question) => (
            <KeyRow
              key={question}
              question={question}
              chosen={answers[question]}
              onChoose={(answer) => {
                onChange({ ...answers, [question]: answer });
              }}
            />
          ))}
        </details>
      ))}
      {answered ? (
        <div role="status">
          <h3>{t('key.fitsSoFar')}</h3>
          <p className="hand">{fitting.map((s) => speciesName(s, locale)).join(', ')}</p>
        </div>
      ) : null}
    </section>
  );
}

function KeyRow({
  question,
  chosen,
  onChoose,
}: {
  question: KeyQuestion;
  chosen: KeyAnswer | undefined;
  onChoose: (answer: KeyAnswer | undefined) => void;
}) {
  const t = useT();
  const id = useId();
  return (
    <div className="key-row" role="group" aria-labelledby={id}>
      <span id={id}>{t(`key.q.${question}`)}</span>
      <span className="button-row">
        {answersTo(question).map((answer) => (
          <DrawnButton
            key={answer}
            seed={`key-${question}-${answer}`}
            aria-pressed={chosen === answer}
            onClick={() => {
              // Tapping the chosen answer again takes it back
              onChoose(chosen === answer ? undefined : answer);
            }}
          >
            {t(`key.a.${answerId(question, answer)}`)}
          </DrawnButton>
        ))}
      </span>
    </div>
  );
}

function KeySettings({
  saved,
  onChange,
}: {
  saved: string | null;
  onChange: (k: string | null) => void;
}) {
  const t = useT();
  const id = useId();
  const [draft, setDraft] = useState('');
  const remaining = remainingToday();
  const store = (value: string | null) => {
    setPlantnetKey(value);
    onChange(plantnetKey());
    setDraft('');
    // Photos waiting for a key can go now
    void runQueue();
  };
  return (
    <details className="section key-settings" open={saved === null}>
      <summary>{t('snap.keyTitle')}</summary>
      {saved === null ? (
        <>
          <p className="small">{t('snap.keyIntro', { origin: location.origin })}</p>
          <label htmlFor={id} className="small faded">
            {t('snap.keyLabel')}
          </label>
          <input
            id={id}
            className="margin-input"
            type="password"
            autoComplete="off"
            value={draft}
            onChange={(event) => {
              setDraft(event.target.value);
            }}
          />
          <DrawnButton
            seed="key-save"
            disabled={draft.trim() === ''}
            onClick={() => {
              store(draft);
            }}
          >
            {t('snap.keySave')}
          </DrawnButton>
        </>
      ) : (
        <>
          <p className="small">{t('snap.keySaved')}</p>
          {remaining === null ? null : (
            <p className="small faded">{t('snap.remaining', { count: remaining })}</p>
          )}
          <DrawnButton
            seed="key-forget"
            onClick={() => {
              store(null);
            }}
          >
            {t('snap.keyForget')}
          </DrawnButton>
        </>
      )}
    </details>
  );
}
