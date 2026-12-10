import {
  useId,
  useRef,
  useState,
  type CSSProperties,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { SNAP } from '../config/snap';
import { COINS, TRACKS, type Coin } from '../config/tracks';
import { useLocale } from '../i18n/I18nProvider';
import { useT } from '../i18n/useT';
import { log } from '../log';
import { notebook } from '../notebook/db';
import { saveFind } from '../notebook/finds';
import { PACK, speciesById, speciesName } from '../pack/pack';
import { TRACK_KEY, TRACK_QUESTIONS, type TrackAnswer, type TrackQuestion } from '../pack/schema';
import { preparePhoto } from '../snap/photo';
import { tracksFind } from '../tracks/find';
import {
  coinScale,
  distance,
  fitEllipse,
  lineScale,
  roundness,
  type Ellipse,
  type Point,
} from '../tracks/geometry';
import {
  rankPrints,
  trackAnswerId,
  trackEvidence,
  uncovered,
  type Measurements,
  type TrackAnswers,
} from '../tracks/score';
import { TRACK_TABLE } from '../tracks/table';
import { DrawnButton, InkLine, Wash } from '../ui/draw/Drawn';
import { Icon } from '../ui/icons';
import { findHref, go, href } from './route';

type ScaleMode = 'coin' | 'hand' | 'ruler';
type Tool = 'scale' | 'length' | 'width' | 'toes';
interface Photo {
  blob: Blob;
  url: string;
  width: number;
  height: number;
}

const HAND_KEY = 'stezhka.handWidthMm';
const storedHand = () => {
  const mm = Number(localStorage.getItem(HAND_KEY));
  return mm > 0 ? mm : null;
};
/** "5,5" or "5.5" cm as typed, in mm; null when blank or not a size */
const typedMm = (cm: string) => {
  const value = Number(cm.replace(',', '.'));
  return cm.trim() !== '' && value > 0 ? value * 10 : null;
};

/**
 * Tracks: photograph a print beside a coin or your hand, measure it with pencil lines,
 * count its toes, say what you see, and add the trail if it helps. Works with no signal.
 */
export function Tracks() {
  const t = useT();
  const { locale } = useLocale();
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [trail, setTrail] = useState<Photo | null>(null);
  const [mode, setMode] = useState<ScaleMode>('coin');
  const [coin, setCoin] = useState<Coin>('pln1');
  const [handMm, setHandMm] = useState(storedHand);
  const [scaleTaps, setScaleTaps] = useState<Point[]>([]);
  const [tool, setTool] = useState<Tool>('scale');
  const [lengthLine, setLengthLine] = useState<Point[]>([]);
  const [widthLine, setWidthLine] = useState<Point[]>([]);
  const [toeMarks, setToeMarks] = useState<Point[]>([]);
  const [toes, setToes] = useState<number | null>(null);
  const [ruler, setRuler] = useState({ length: '', width: '' });
  const [stride, setStride] = useState('');
  const [straddle, setStraddle] = useState('');
  const [answers, setAnswers] = useState<TrackAnswers>({});
  const [showX, setShowX] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const ellipse = mode === 'coin' ? fitEllipse(scaleTaps) : null;
  const [handA, handB] = scaleTaps;
  const mmPerPx =
    mode === 'coin'
      ? ellipse && coinScale(ellipse, COINS[coin])
      : mode === 'hand' && handA && handB && handMm
        ? lineScale(handA, handB, handMm)
        : null;
  const tilted = ellipse !== null && roundness(ellipse) < TRACKS.minCoinRoundness;
  const lineMm = ([a, b]: Point[]) => (a && b && mmPerPx ? distance(a, b) * mmPerPx : null);
  const measured: Measurements = {
    length: mode === 'ruler' ? typedMm(ruler.length) : lineMm(lengthLine),
    width: mode === 'ruler' ? typedMm(ruler.width) : lineMm(widthLine),
    stride: typedMm(stride),
    straddle: typedMm(straddle),
    toes,
  };

  const clearScale = () => {
    setScaleTaps([]);
    setLengthLine([]);
    setWidthLine([]);
    setTool('scale');
  };

  const tap = (p: Point) => {
    if (tool === 'scale') {
      if (mode === 'coin') setScaleTaps((taps) => [...taps, p].slice(-12));
      // A third tap on the palm starts the line again
      else setScaleTaps((taps) => (taps.length >= 2 ? [p] : [...taps, p]));
    } else if (tool === 'length') {
      setLengthLine((line) => (line.length >= 2 ? [p] : [...line, p]));
    } else if (tool === 'width') {
      setWidthLine((line) => (line.length >= 2 ? [p] : [...line, p]));
    } else if (photo) {
      // Tapping a toe again takes it back
      const near = Math.max(photo.width, photo.height) / 30;
      const kept = toeMarks.filter((m) => distance(m, p) > near);
      const marks = kept.length < toeMarks.length ? kept : [...toeMarks, p].slice(0, 5);
      setToeMarks(marks);
      setToes(marks.length === 0 ? null : marks.length);
    }
  };

  const save = async () => {
    setSaving(true);
    setProblem(null);
    const { observation, media } = tracksFind(
      { print: photo?.blob ?? null, trail: trail?.blob ?? null },
      measured,
      answers,
      new Date(),
    );
    try {
      await saveFind(notebook, observation, media);
    } catch (error) {
      setSaving(false);
      setProblem(t('tracks.saveFailed', { reason: String(error) }));
      return;
    }
    go(findHref(observation.id));
  };

  const told = trackEvidence(measured, answers).length > 0;
  const scaleSet = mmPerPx !== null || mode === 'ruler';
  return (
    <main className="page tracks">
      <a className="text-link small" href={href('home')}>
        ← {t('nav.back')}
      </a>
      <header className="page-head">
        <span className="sense-mark">
          <Wash seed="sense-wash-tracks" kind="track" />
          <Icon name="paw" size={34} />
        </span>
        <h1>{t('sense.tracks')}</h1>
        <p className="faded">{t('sense.tracks.hint')}</p>
      </header>
      <InkLine seed="sense-line-tracks" draw />

      <section className="section" aria-labelledby="tracks-print">
        <h2 id="tracks-print">{t('tracks.print')}</h2>
        <p className="hand">{t('tracks.guide')}</p>
        <TakePhoto
          seed="tracks-take"
          label={t(photo ? 'tracks.retake' : 'tracks.take')}
          onPhoto={(taken) => {
            setPhoto(taken);
            clearScale();
            setToeMarks([]);
            setToes(null);
          }}
          onProblem={() => {
            setProblem(t('tracks.photoFailed'));
          }}
        />
        {problem ? <p role="alert">{problem}</p> : null}
      </section>

      <section className="section" aria-labelledby="tracks-scale">
        <h2 id="tracks-scale">{t('tracks.scale')}</h2>
        <p className="small faded">{t('tracks.scaleIntro')}</p>
        <div className="button-row">
          {(['coin', 'hand', 'ruler'] as const).map((m) => (
            <DrawnButton
              key={m}
              seed={`scale-${m}`}
              aria-pressed={mode === m}
              onClick={() => {
                setMode(m);
                clearScale();
              }}
            >
              {t(`tracks.scale.${m}`)}
            </DrawnButton>
          ))}
        </div>

        {mode === 'coin' ? (
          <>
            <div className="button-row">
              {(Object.keys(COINS) as Coin[]).map((c) => (
                <DrawnButton
                  key={c}
                  seed={`coin-${c}`}
                  aria-pressed={coin === c}
                  onClick={() => {
                    setCoin(c);
                  }}
                >
                  {t(`tracks.coin.${c}`)}
                </DrawnButton>
              ))}
            </div>
            {photo && !ellipse ? (
              <p className="small">{t('tracks.coinTap', { count: scaleTaps.length })}</p>
            ) : null}
            {tilted ? <p role="alert">{t('tracks.tilted')}</p> : null}
          </>
        ) : null}

        {mode === 'hand' ? (
          <HandWidth
            mm={handMm}
            onChange={(mm) => {
              setHandMm(mm);
              if (mm) localStorage.setItem(HAND_KEY, String(mm));
            }}
          />
        ) : null}
        {mode === 'hand' && photo && scaleTaps.length < 2 ? (
          <p className="small">{t('tracks.handTap')}</p>
        ) : null}

        {mode === 'ruler' ? (
          <div className="ruler">
            <CmField
              label={t('tracks.lengthCm')}
              value={ruler.length}
              onChange={(length) => {
                setRuler({ ...ruler, length });
              }}
            />
            <CmField
              label={t('tracks.widthCm')}
              value={ruler.width}
              onChange={(width) => {
                setRuler({ ...ruler, width });
              }}
            />
          </div>
        ) : null}

        {mode !== 'ruler' && mmPerPx !== null ? (
          <p className="small" role="status">
            {t('tracks.scaleReady')}
          </p>
        ) : null}
        {mode !== 'ruler' && scaleTaps.length > 0 ? (
          <DrawnButton seed="scale-again" onClick={clearScale}>
            {t('tracks.scaleAgain')}
          </DrawnButton>
        ) : null}
        {!scaleSet && photo ? <p className="small faded">{t('tracks.noScale')}</p> : null}
      </section>

      {photo ? (
        <section className="section" aria-labelledby="tracks-measure">
          <h2 id="tracks-measure">{t('tracks.measure')}</h2>
          <div className="button-row">
            {(['length', 'width', 'toes'] as const).map((name) => (
              <DrawnButton
                key={name}
                seed={`tool-${name}`}
                aria-pressed={tool === name}
                disabled={name !== 'toes' && (mmPerPx === null || mode === 'ruler')}
                onClick={() => {
                  setTool(name);
                }}
              >
                {t(`tracks.tool.${name}`)}
              </DrawnButton>
            ))}
            <DrawnButton
              seed="show-x"
              aria-pressed={showX}
              onClick={() => {
                setShowX(!showX);
              }}
            >
              {t(showX ? 'tracks.hideX' : 'tracks.showX')}
            </DrawnButton>
          </div>
          {tool !== 'scale' ? (
            <p className="small">{t(tool === 'toes' ? 'tracks.tapToes' : 'tracks.tapEnds')}</p>
          ) : null}
          <Board photo={photo} label={t('tracks.board', { tool })} onTap={tap}>
            {ellipse ? <CoinOutline ellipse={ellipse} /> : null}
            {mode === 'coin' ? scaleTaps.map((p, i) => <Dot key={i} at={p} photo={photo} />) : null}
            {mode === 'hand' ? <Measured line={scaleTaps} mm={handMm} photo={photo} /> : null}
            <Measured line={lengthLine} mm={measured.length} photo={photo} />
            <Measured line={widthLine} mm={measured.width} photo={photo} />
            {toeMarks.map((p, i) => (
              <Toe key={i} at={p} photo={photo} />
            ))}
            {showX ? (
              <XTest points={[...lengthLine, ...widthLine, ...toeMarks]} photo={photo} />
            ) : null}
          </Board>
        </section>
      ) : null}

      <section className="section" aria-labelledby="tracks-see">
        <h2 id="tracks-see">{t('key.title')}</h2>
        <div className="key-row" role="group" aria-labelledby="tracks-toes">
          <span id="tracks-toes">{t('tracks.toes')}</span>
          <span className="button-row">
            {[2, 3, 4, 5].map((n) => (
              <DrawnButton
                key={n}
                seed={`toes-${String(n)}`}
                aria-pressed={toes === n}
                onClick={() => {
                  setToeMarks([]);
                  setToes(toes === n ? null : n);
                }}
              >
                {n}
              </DrawnButton>
            ))}
          </span>
          <span className="small faded">{t('tracks.toesHint')}</span>
        </div>
        {(['birdFoot', 'claws', 'xTest'] as const).map((question) => (
          <AnswerRow key={question} question={question} answers={answers} onChange={setAnswers} />
        ))}
      </section>

      <details className="section trail" open={trail !== null}>
        <summary>
          <h2>{t('tracks.trail')}</h2>
        </summary>
        <p className="small">{t('tracks.trailIntro')}</p>
        <TakePhoto
          seed="trail-take"
          label={t('tracks.trailTake')}
          onPhoto={setTrail}
          onProblem={() => {
            setProblem(t('tracks.photoFailed'));
          }}
        />
        {trail ? (
          <img className="evidence-photo" src={trail.url} alt={t('tracks.trailAlt')} />
        ) : null}
        {TRACK_QUESTIONS.filter((q) => q === 'gait' || q === 'line').map((question) => (
          <AnswerRow key={question} question={question} answers={answers} onChange={setAnswers} />
        ))}
        <CmField label={t('tracks.strideCm')} value={stride} onChange={setStride} />
        <CmField label={t('tracks.straddleCm')} value={straddle} onChange={setStraddle} />
      </details>

      <FitsSoFar measured={measured} answers={answers} told={told} locale={locale} />

      <section className="section" aria-label={t('tracks.save')}>
        <DrawnButton
          seed="tracks-save"
          disabled={saving || (!told && !photo)}
          onClick={() => void save()}
        >
          {t('tracks.save')}
        </DrawnButton>
      </section>
    </main>
  );
}

function TakePhoto({
  seed,
  label,
  onPhoto,
  onProblem,
}: {
  seed: string;
  label: string;
  onPhoto: (photo: Photo) => void;
  onProblem: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const take = async (file: File) => {
    try {
      // Redrawn without EXIF, like Snap's: the place the photo was taken stays out of it
      const blob = await preparePhoto(file, SNAP);
      const bitmap = await createImageBitmap(blob);
      onPhoto({ blob, url: URL.createObjectURL(blob), width: bitmap.width, height: bitmap.height });
      bitmap.close();
    } catch (error) {
      log.warn('Tracks could not read the photo', { error: String(error) });
      onProblem();
    }
  };
  return (
    <>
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
      <DrawnButton seed={seed} onClick={() => input.current?.click()}>
        <Icon name="paw" size={18} />
        {label}
      </DrawnButton>
    </>
  );
}

/** The photo with a pencil layer over it, in the photo's own pixels */
function Board({
  photo,
  label,
  onTap,
  children,
}: {
  photo: Photo;
  label: string;
  onTap: (p: Point) => void;
  children: ReactNode;
}) {
  const t = useT();
  const down = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    onTap({
      x: ((event.clientX - box.left) / box.width) * photo.width,
      y: ((event.clientY - box.top) / box.height) * photo.height,
    });
  };
  return (
    <div className="board" aria-label={label} role="group">
      <img src={photo.url} alt={t('tracks.photoAlt')} />
      <svg
        viewBox={`0 0 ${String(photo.width)} ${String(photo.height)}`}
        onPointerDown={down}
        aria-hidden="true"
        style={{ '--pencil': String(Math.max(photo.width, photo.height) / 250) } as CSSProperties}
      >
        {children}
      </svg>
    </div>
  );
}

const unit = (photo: Photo) => Math.max(photo.width, photo.height) / 100;

function Dot({ at, photo }: { at: Point; photo: Photo }) {
  return <circle className="pencil-dot" cx={at.x} cy={at.y} r={unit(photo) * 0.6} />;
}

function Toe({ at, photo }: { at: Point; photo: Photo }) {
  return <circle className="pencil" cx={at.x} cy={at.y} r={unit(photo) * 2} />;
}

function CoinOutline({ ellipse }: { ellipse: Ellipse }) {
  return (
    <ellipse
      className="pencil"
      cx={ellipse.center.x}
      cy={ellipse.center.y}
      rx={ellipse.major / 2}
      ry={ellipse.minor / 2}
      transform={`rotate(${String((ellipse.angle * 180) / Math.PI)} ${String(ellipse.center.x)} ${String(ellipse.center.y)})`}
    />
  );
}

/** A pencil line between two taps, labelled with its length by hand: "5.5 cm" */
function Measured({ line, mm, photo }: { line: Point[]; mm: number | null; photo: Photo }) {
  const t = useT();
  const [a, b] = line;
  if (!a) return null;
  if (!b) return <Dot at={a} photo={photo} />;
  return (
    <g>
      <line className="pencil" x1={a.x} y1={a.y} x2={b.x} y2={b.y} />
      <Dot at={a} photo={photo} />
      <Dot at={b} photo={photo} />
      {mm === null ? null : (
        <text
          className="pencil-label"
          // A third of the way along and off to one side, so crossing lines keep their labels apart
          x={a.x + (b.x - a.x) / 3 + ((b.y - a.y) / distance(a, b)) * unit(photo) * 2}
          y={a.y + (b.y - a.y) / 3 - ((b.x - a.x) / distance(a, b)) * unit(photo) * 2}
          fontSize={unit(photo) * 5}
        >
          {t('tracks.cm', { cm: Math.round(mm) / 10 })}
        </text>
      )}
    </g>
  );
}

/**
 * The X-test: an X across the print, from its marked ends and toes (or the middle of the
 * photo). Whether it fits between the pads is the user's call.
 */
function XTest({ points, photo }: { points: Point[]; photo: Photo }) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const box =
    points.length >= 2
      ? {
          left: Math.min(...xs),
          right: Math.max(...xs),
          top: Math.min(...ys),
          bottom: Math.max(...ys),
        }
      : {
          left: photo.width * 0.35,
          right: photo.width * 0.65,
          top: photo.height * 0.3,
          bottom: photo.height * 0.7,
        };
  return (
    <g className="x-test">
      <line className="pencil" x1={box.left} y1={box.top} x2={box.right} y2={box.bottom} />
      <line className="pencil" x1={box.right} y1={box.top} x2={box.left} y2={box.bottom} />
    </g>
  );
}

function HandWidth({ mm, onChange }: { mm: number | null; onChange: (mm: number | null) => void }) {
  const t = useT();
  const [draft, setDraft] = useState(mm === null ? '' : String(mm / 10));
  return (
    <CmField
      label={t('tracks.handWidth')}
      value={draft}
      onChange={(cm) => {
        setDraft(cm);
        onChange(typedMm(cm));
      }}
    />
  );
}

function CmField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (cm: string) => void;
}) {
  const id = useId();
  return (
    <span className="cm-field">
      <label htmlFor={id} className="small faded">
        {label}
      </label>
      <input
        id={id}
        className="margin-input"
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      />
    </span>
  );
}

function AnswerRow({
  question,
  answers,
  onChange,
}: {
  question: TrackQuestion;
  answers: TrackAnswers;
  onChange: (a: TrackAnswers) => void;
}) {
  const t = useT();
  const id = useId();
  const chosen: TrackAnswer | undefined = answers[question];
  const options: readonly TrackAnswer[] = TRACK_KEY[question];
  return (
    <div className="key-row" role="group" aria-labelledby={id}>
      <span id={id}>{t(`tracks.q.${question}`)}</span>
      <span className="button-row">
        {options.map((answer) => (
          <DrawnButton
            key={answer}
            seed={`track-${question}-${answer}`}
            aria-pressed={chosen === answer}
            onClick={() => {
              // Tapping the chosen answer again takes it back
              onChange({ ...answers, [question]: chosen === answer ? undefined : answer });
            }}
          >
            {t(`tracks.a.${trackAnswerId(question, answer)}`)}
          </DrawnButton>
        ))}
      </span>
    </div>
  );
}

/** What the key alone makes of it so far, and the animals it can't weigh yet */
function FitsSoFar({
  measured,
  answers,
  told,
  locale,
}: {
  measured: Measurements;
  answers: TrackAnswers;
  told: boolean;
  locale: 'en' | 'uk';
}) {
  const t = useT();
  const fitting = told
    ? rankPrints(
        {
          measured,
          answers,
          observedAt: new Date().toISOString(),
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        },
        TRACK_TABLE,
        speciesById,
        TRACKS,
      )
        .filter((r) => r.likelihood >= TRACKS.fitsShown)
        .flatMap((r) => speciesById(r.taxonId) ?? [])
    : [];
  const missing = uncovered(TRACK_TABLE, PACK.species);
  return (
    <section className="section" aria-labelledby="tracks-fits" role="status">
      {told ? (
        <>
          <h2 id="tracks-fits">{t('tracks.fits')}</h2>
          <p className="hand">
            {fitting.length > 0
              ? fitting.map((s) => speciesName(s, locale)).join(', ')
              : t('tracks.fitsNone')}
          </p>
        </>
      ) : null}
      <p className="small faded">
        {t('tracks.uncovered', {
          count: missing.length,
          names: missing.map((s) => speciesName(s, locale)).join(', '),
        })}
      </p>
    </section>
  );
}
