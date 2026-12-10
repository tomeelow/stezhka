import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/useT';
import type { Evidence, EvidenceRef } from '../identify/types';
import { TRACK_KEY, PLANT_KEY, type KeyQuestion, type TrackQuestion } from '../pack/schema';
import { answerId } from '../snap/key';
import { trackAnswerId } from '../tracks/score';
import type { Media, Observation } from '../notebook/observation';
import { DrawnButton } from '../ui/draw/Drawn';
import { Icon } from '../ui/icons';

/**
 * The part of the user's own evidence a clue came from: the span of their clip, their
 * photo, their measurement, what they saw, or the place-and-season prior.
 */
export function EvidenceView({
  reference,
  find,
  media,
}: {
  reference: EvidenceRef;
  find: Observation;
  media: readonly Media[];
}) {
  const t = useT();
  if (reference.type === 'prior')
    return <span className="evidence small faded">{t('evidence.prior')}</span>;

  const evidence = find.evidence.find((e) => e.id === reference.evidenceId);
  if (evidence?.type === 'observation')
    return <span className="evidence small faded">{t('evidence.observation')}</span>;
  if (evidence?.type === 'measurement') {
    return (
      <span className="evidence small faded">
        {t(evidence.unit === 'mm' ? 'evidence.mm' : 'evidence.count', { value: evidence.value })}
      </span>
    );
  }
  const blob =
    evidence && 'mediaId' in evidence
      ? media.find((m) => m.id === evidence.mediaId)?.blob
      : undefined;
  if (!blob) return <span className="evidence small faded">{t('evidence.gone')}</span>;
  if (reference.type === 'clipSpan')
    return <ClipSpan blob={blob} startS={reference.startS} endS={reference.endS} />;
  return <Photo blob={blob} />;
}

function ClipSpan({ blob, startS, endS }: { blob: Blob; startS: number; endS: number }) {
  const t = useT();
  const playing = useRef<{ audio: HTMLAudioElement; url: string } | null>(null);
  const [failed, setFailed] = useState(false);

  const stop = () => {
    if (!playing.current) return;
    playing.current.audio.pause();
    URL.revokeObjectURL(playing.current.url);
    playing.current = null;
  };
  useEffect(() => stop, []);

  const play = () => {
    stop();
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    playing.current = { audio, url };
    audio.addEventListener('timeupdate', () => {
      if (audio.currentTime >= endS) stop();
    });
    audio.addEventListener('error', () => {
      setFailed(true);
    });
    audio.currentTime = startS;
    audio.play().catch(() => {
      setFailed(true);
    });
  };

  return (
    <span className="evidence">
      <DrawnButton seed={`play-${String(startS)}`} onClick={play}>
        <Icon name="play" size={18} />
        {t('evidence.play', { start: startS, end: endS })}
      </DrawnButton>
      {failed ? (
        <span className="small faded" role="status">
          {t('evidence.cantPlay')}
        </span>
      ) : null}
    </span>
  );
}

function Photo({ blob }: { blob: Blob }) {
  const t = useT();
  return (
    <img
      className="evidence-photo"
      alt={t('evidence.photo')}
      ref={(img) => {
        if (!img) return;
        const url = URL.createObjectURL(blob);
        img.src = url;
        return () => {
          URL.revokeObjectURL(url);
        };
      }}
    />
  );
}

/**
 * Everything kept with a find, when no clue points at it: an "I don't know" keeps its
 * photo, clip, measurements and answers in view, so the find can be checked again.
 */
export function Recorded({ find, media }: { find: Observation; media: readonly Media[] }) {
  const t = useT();
  if (find.evidence.length === 0) return null;
  return (
    <>
      <h3>{t('find.recorded')}</h3>
      <ul className="clues">
        {find.evidence.map((evidence) => (
          <li key={evidence.id}>
            <RecordedLabel evidence={evidence} />
            <EvidenceView reference={referenceTo(evidence)} find={find} media={media} />
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * The photos no clue points at: a print measured on a photo has clues that point at the
 * measurements, so the photo itself would otherwise drop out of view.
 */
export function UnpointedPhotos({
  find,
  media,
  pointed,
}: {
  find: Observation;
  media: readonly Media[];
  pointed: ReadonlySet<string>;
}) {
  return find.evidence
    .filter((e) => e.type === 'photo' && !pointed.has(e.id))
    .map((evidence) => (
      <EvidenceView key={evidence.id} reference={referenceTo(evidence)} find={find} media={media} />
    ));
}

function referenceTo(evidence: Evidence): EvidenceRef {
  switch (evidence.type) {
    case 'clip':
      return {
        type: 'clipSpan',
        evidenceId: evidence.id,
        startS: 0,
        endS: evidence.durationS,
        lowHz: null,
        highHz: null,
      };
    case 'photo':
    case 'measurement':
    case 'observation':
      return { type: evidence.type, evidenceId: evidence.id };
  }
}

function RecordedLabel({ evidence }: { evidence: Evidence }) {
  const t = useT();
  if (evidence.type === 'measurement')
    return <span>{t('evidence.named', { name: evidence.name })}</span>;
  if (evidence.type !== 'observation') return null;
  const { question, answer } = evidence;
  if (isPlantQuestion(question)) {
    const fits = PLANT_KEY[question].find((a) => a === answer);
    return fits ? <span>{t(`key.a.${answerId(question, fits)}`)}</span> : null;
  }
  const fits = TRACK_KEY[question].find((a) => a === answer);
  return fits ? <span>{t(`tracks.a.${trackAnswerId(question, fits)}`)}</span> : null;
}

const isPlantQuestion = (q: KeyQuestion | TrackQuestion): q is KeyQuestion => q in PLANT_KEY;
