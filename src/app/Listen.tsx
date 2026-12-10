import { useEffect, useMemo, useRef, useState } from 'react';
import type { Progress } from '../clients/models';
import { useLocale } from '../i18n/I18nProvider';
import type { Locale } from '../i18n/locale';
import { useT } from '../i18n/useT';
import { wholePercents } from '../identify/decide';
import { birdModelStatus, loadBirdModel, type BirdModel } from '../listen/bird-model';
import { LISTEN } from '../config/listen';
import { taxonIdOf } from '../listen/events';
import { ListenSession, type HeardEvent, type SessionState } from '../listen/session';
import { MAX_HZ, SpectrogramPainter, VISIBLE_S } from '../listen/spectrogram';
import { log } from '../log';
import { notebook } from '../notebook/db';
import { saveFind } from '../notebook/finds';
import { speciesById, speciesName } from '../pack/pack';
import { DrawnButton, GraphPaper, InkLine, Wash } from '../ui/draw/Drawn';
import { loopPath } from '../ui/draw/wobble';
import { Icon } from '../ui/icons';
import { findHref, href } from './route';
import { Why } from './Why';

type ModelState =
  | { status: 'checking' }
  | { status: 'insecure' }
  | { status: 'needed'; bytes: number }
  | { status: 'loading'; progress: Progress | null }
  | { status: 'ready'; model: BirdModel }
  | { status: 'failed'; reason: string };

const message = (error: unknown) => (error instanceof Error ? error.message : String(error));

/** m:ss, for times within a session */
export function clock(seconds: number): string {
  const s = Math.floor(seconds);
  return `${String(Math.floor(s / 60))}:${String(s % 60).padStart(2, '0')}`;
}

/** Listen: hold up the phone, watch the sound drawn, see each song circled and named. */
export function Listen() {
  const t = useT();
  // The microphone and the model cache exist only over https (or on localhost)
  const [model, setModel] = useState<ModelState>(() =>
    window.isSecureContext ? { status: 'checking' } : { status: 'insecure' },
  );

  const load = () => {
    setModel({ status: 'loading', progress: null });
    loadBirdModel((progress) => {
      setModel({ status: 'loading', progress });
    }).then(
      (ready) => {
        setModel({ status: 'ready', model: ready });
      },
      (error: unknown) => {
        setModel({ status: 'failed', reason: message(error) });
      },
    );
  };

  useEffect(() => {
    if (!window.isSecureContext) return;
    // Downloads only on a tap, unless the model is already on the device
    birdModelStatus().then(
      ({ cached, bytes }) => {
        if (cached) load();
        else setModel({ status: 'needed', bytes });
      },
      (error: unknown) => {
        setModel({ status: 'failed', reason: message(error) });
      },
    );
  }, []);

  return (
    <main className="page listen">
      <a className="text-link small" href={href('home')}>
        ← {t('nav.back')}
      </a>
      <header className="page-head">
        <span className="sense-mark">
          <Wash seed="sense-wash-listen" kind="bird" />
          <Icon name="bird" size={34} />
        </span>
        <h1>{t('sense.listen')}</h1>
        <p className="faded">{t('sense.listen.hint')}</p>
      </header>
      <InkLine seed="sense-line-listen" draw />
      {model.status === 'ready' ? (
        <Session model={model.model} />
      ) : (
        <ModelCard state={model} onLoad={load} />
      )}
      <p className="small faded">
        {t('listen.credit')}{' '}
        <a className="text-link" href={href('credits')}>
          {t('home.credits')}
        </a>
      </p>
    </main>
  );
}

function ModelCard({ state, onLoad }: { state: ModelState; onLoad: () => void }) {
  const t = useT();
  if (state.status === 'checking' || state.status === 'ready') return null;
  if (state.status === 'insecure') return <p role="alert">{t('listen.insecure')}</p>;
  return (
    <section className="section model-card" aria-labelledby="model-title">
      <h2 id="model-title">{t('listen.modelTitle')}</h2>
      {state.status === 'needed' ? (
        <>
          <p>{t('listen.modelNeeded', { mb: Math.round(state.bytes / 1e6) })}</p>
          <DrawnButton seed="model-download" onClick={onLoad}>
            {t('listen.download')}
          </DrawnButton>
        </>
      ) : state.status === 'loading' ? (
        <ModelProgress progress={state.progress} />
      ) : (
        <>
          <p role="alert">{t('listen.failed', { reason: state.reason })}</p>
          <DrawnButton seed="model-retry" onClick={onLoad}>
            {t('listen.retry')}
          </DrawnButton>
        </>
      )}
    </section>
  );
}

function ModelProgress({ progress }: { progress: Progress | null }) {
  const t = useT();
  const done = progress === null || progress.loaded >= progress.total;
  const percent = progress ? Math.floor((100 * progress.loaded) / progress.total) : 0;
  return (
    <div role="status">
      <p>{done ? t('listen.loading') : t('listen.downloading', { percent })}</p>
      <progress
        className="ink-progress"
        max={progress?.total}
        value={done ? undefined : progress.loaded}
        aria-label={t('listen.modelTitle')}
      />
    </div>
  );
}

function Session({ model }: { model: BirdModel }) {
  const t = useT();
  const [session, setSession] = useState<ListenSession | null>(null);
  const [state, setState] = useState<SessionState | null>(null);
  const [events, setEvents] = useState<HeardEvent[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    if (!session) return;
    const timer = setInterval(() => {
      setElapsed(session.recording.seconds);
    }, 500);
    return () => {
      clearInterval(timer);
      void session.stop();
    };
  }, [session]);

  const start = async () => {
    setProblem(null);
    setEvents([]);
    setOpen(null);
    try {
      const started = await ListenSession.start(model, {
        onSound: (soundId, singers) => {
          setEvents((list) => {
            // A sound keeps its place in the list; its singers replace what it showed before
            const at = list.findIndex((e) => e.soundId === soundId);
            const rest = list.filter((e) => e.soundId !== soundId);
            return at < 0 ? [...list, ...singers] : rest.toSpliced(at, 0, ...singers);
          });
        },
        onState: setState,
      });
      setState({ status: 'listening' });
      setSession(started);
    } catch (error) {
      log.warn('Listen could not start', { error: message(error) });
      setProblem(
        error instanceof DOMException && error.name === 'NotAllowedError'
          ? t('listen.micDenied')
          : message(error),
      );
    }
  };

  const listening = state !== null && state.status !== 'stopped';
  const openEvent = events.find((e) => e.id === open) ?? null;

  return (
    <>
      <div className="listen-controls">
        {listening ? (
          <DrawnButton seed="listen-stop" onClick={() => void session?.stop()}>
            {t('listen.stop')}
          </DrawnButton>
        ) : (
          <DrawnButton seed="listen-start" className="primary" onClick={() => void start()}>
            <Icon name="bird" size={22} />
            {t('listen.start')}
          </DrawnButton>
        )}
        {state ? (
          <p className="hand" role="status">
            {t(listening ? 'listen.listening' : 'listen.stopped', { elapsed: clock(elapsed) })}
          </p>
        ) : null}
      </div>
      {state?.status === 'paused' ? (
        <p role="alert">
          {t('listen.paused')}{' '}
          <DrawnButton seed="listen-resume" onClick={() => void session?.resume()}>
            {t('listen.resume')}
          </DrawnButton>
        </p>
      ) : null}
      {state?.status === 'stopped' && state.reason !== 'user' ? (
        <p role="alert">
          {state.reason === 'full'
            ? t('listen.full', { minutes: LISTEN.maxSessionS / 60 })
            : t('listen.micGone')}
        </p>
      ) : null}
      {problem ? <p role="alert">{problem}</p> : null}

      <LiveSound session={session} events={events} onOpen={setOpen} />
      <HeardList
        events={events}
        stoppedAfter={state?.status === 'stopped' ? elapsed : null}
        onOpen={setOpen}
      />
      {session && openEvent ? (
        <EventSheet
          session={session}
          event={openEvent}
          model={model}
          onClose={() => {
            setOpen(null);
          }}
        />
      ) : null}
    </>
  );
}

/** The name an event is labelled with: its leading candidate; null for "not sure". */
function eventName(event: HeardEvent, locale: Locale): string | null {
  const identification = event.result.identification;
  if (identification.status === 'unknown') return null;
  const id = identification.candidates[0]?.taxonId ?? '';
  const species = speciesById(id);
  return species ? speciesName(species, locale) : id;
}

function LiveSound({
  session,
  events,
  onOpen,
}: {
  session: ListenSession | null;
  events: readonly HeardEvent[];
  onOpen: (id: string) => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const name = (event: HeardEvent) => eventName(event, locale);
  const canvas = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const observer = new ResizeObserver(() => {
      setSize({ width: element.clientWidth, height: element.clientHeight });
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const element = canvas.current;
    if (!session || !element || size.width === 0) return;
    element.width = Math.round(size.width * devicePixelRatio);
    element.height = Math.round(size.height * devicePixelRatio);
    const painter = new SpectrogramPainter(element);
    const pxPerS = size.width / VISIBLE_S;
    let frame = 0;
    const draw = () => {
      const now = session.recording.seconds;
      if (session.analyser) painter.draw(session.analyser, now);
      if (layer.current)
        layer.current.style.transform = `translateX(${String(size.width - now * pxPerS)}px)`;
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [session, size]);

  const pxPerS = size.width / VISIBLE_S;
  const y = (hz: number) => (1 - hz / MAX_HZ) * size.height;
  // Every other singer of a sound writes its name below, so overlapping names don't collide
  const second = new Set(
    events
      .filter((e, i) => events.slice(0, i).filter((o) => o.soundId === e.soundId).length % 2 === 1)
      .map((e) => e.id),
  );
  const axis = [2, 4, 6, 8, 10];

  return (
    <figure className="live-sound">
      <GraphPaper>
        <canvas
          ref={canvas}
          className="spectrogram"
          role="img"
          aria-label={t('listen.spectrogram')}
        />
        <div className="axis" aria-hidden="true">
          {axis.map((khz) => (
            <span key={khz} style={{ top: `${String(y(khz * 1000))}px` }}>
              {t('listen.khz', { value: khz })}
            </span>
          ))}
        </div>
        <div className="annotations" ref={layer}>
          {events.map((event) => {
            const m = event.evidence.measurement;
            const top = m ? y(m.highHz) - 8 : size.height * 0.2;
            const bottom = m ? y(m.lowHz) + 8 : size.height * 0.75;
            const label = name(event) ?? t('listen.notSure');
            return (
              <button
                key={event.id}
                type="button"
                className={[
                  'annotation',
                  event.closed ? '' : 'growing',
                  second.has(event.id) ? 'second' : '',
                ].join(' ')}
                style={{
                  left: `${String(event.evidence.startS * pxPerS)}px`,
                  width: `${String((event.evidence.endS - event.evidence.startS) * pxPerS)}px`,
                  top: `${String(top)}px`,
                  height: `${String(bottom - top)}px`,
                }}
                aria-label={label}
                onClick={() => {
                  onOpen(event.id);
                }}
              >
                <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                  <path d={loopPath(event.id)} pathLength={1} />
                </svg>
                <span className="hand annotation-label">{name(event) ?? '?'}</span>
              </button>
            );
          })}
        </div>
      </GraphPaper>
      <figcaption className="small faded">{t('listen.spectrogram')}</figcaption>
    </figure>
  );
}

/**
 * Every species heard so far, in the order they were first heard, with how many songs; and
 * the songs not placed. Once the session stops, a summary line heads it.
 */
function HeardList({
  events,
  stoppedAfter,
  onOpen,
}: {
  events: readonly HeardEvent[];
  /** The session's length once it has stopped */
  stoppedAfter: number | null;
  onOpen: (id: string) => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const rows = useMemo(() => {
    const byName = new Map<string, { event: HeardEvent; percent: number; songs: number }>();
    for (const event of events) {
      const identification = event.result.identification;
      const key = eventName(event, locale) ?? '';
      const percent =
        identification.status === 'candidates' ? (wholePercents(identification)[0] ?? 0) : 0;
      const seen = byName.get(key);
      const songs = (seen?.songs ?? 0) + 1;
      // A row keeps its place in the list, and shows its most confident song
      byName.set(
        key,
        !seen || percent >= seen.percent ? { event, percent, songs } : { ...seen, songs },
      );
    }
    return [...byName.entries()];
  }, [events, locale]);

  return (
    <section className="section" aria-labelledby="heard">
      <h2 id="heard">{t('listen.heard')}</h2>
      {stoppedAfter !== null && events.length > 0 ? (
        <p className="hand" data-testid="listen-summary">
          {t('listen.summary', {
            species: rows.filter(([key]) => key !== '').length,
            songs: events.length,
            duration: clock(stoppedAfter),
          })}
        </p>
      ) : null}
      {rows.length === 0 ? (
        <p className="hand faded">{t('listen.nothingYet')}</p>
      ) : (
        <ul className="heard-list">
          {rows.map(([key, { event, percent, songs }]) => (
            <li key={key || 'unknown'}>
              <button
                type="button"
                className="heard"
                onClick={() => {
                  onOpen(event.id);
                }}
              >
                <span className="candidate-name">{key || t('listen.notSure')}</span>
                <span className="hand">
                  {key ? `${t('find.share', { percent })} · ` : ''}
                  {t('listen.at', { time: clock(event.evidence.startS) })}
                  {songs > 1 ? ` · ${t('listen.songs', { count: songs })}` : ''}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EventSheet({
  session,
  event,
  model,
  onClose,
}: {
  session: ListenSession;
  event: HeardEvent;
  model: BirdModel;
  onClose: () => void;
}) {
  const t = useT();
  const { locale } = useLocale();
  const name = (event: HeardEvent) => eventName(event, locale);
  const dialog = useRef<HTMLDialogElement>(null);
  const [whole, setWhole] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const find = useMemo(() => session.toFind(event, false), [session, event]);

  useEffect(() => {
    dialog.current?.showModal();
  }, []);

  const ruledOut = event.result.ruledOut.map(({ taxonId }) => {
    const label = model.labels.find((l) => taxonIdOf(l.sci) === taxonId);
    return label?.sci ?? taxonId;
  });
  const minutes = Math.max(1, Math.round(session.recording.seconds / 60));

  const save = async () => {
    const { observation, media } = whole ? session.toFind(event, true) : find;
    await saveFind(notebook, observation, [media]);
    setSaved(observation.id);
  };

  return (
    <dialog ref={dialog} className="sheet" aria-labelledby="sheet-title" onClose={onClose}>
      <header>
        <h2 id="sheet-title">{name(event) ?? t('listen.notSure')}</h2>
        <p className="hand">{t('listen.at', { time: clock(event.evidence.startS) })}</p>
      </header>
      <Why find={find.observation} media={[find.media]} />
      {ruledOut.length > 0 ? (
        <p className="small faded">
          {t('listen.ruledOut', {
            names: new Intl.ListFormat(locale, { type: 'conjunction' }).format(ruledOut),
          })}
        </p>
      ) : null}
      {saved ? (
        <p role="status">
          {t('listen.saved')}{' '}
          <a className="text-link" href={findHref(saved)}>
            {t('listen.openFind')}
          </a>
        </p>
      ) : (
        <>
          <DrawnButton
            seed="sheet-whole"
            aria-pressed={whole}
            onClick={() => {
              setWhole(!whole);
            }}
          >
            {t('listen.keepWhole', { minutes })}
          </DrawnButton>
          <DrawnButton seed="sheet-save" className="primary" onClick={() => void save()}>
            {t('listen.save')}
          </DrawnButton>
        </>
      )}
      <DrawnButton
        seed="sheet-close"
        onClick={() => {
          dialog.current?.close();
        }}
      >
        {t('listen.close')}
      </DrawnButton>
    </dialog>
  );
}
