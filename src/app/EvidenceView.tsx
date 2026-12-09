import { useEffect, useRef, useState } from 'react';
import { useT } from '../i18n/useT';
import type { EvidenceRef } from '../identify/types';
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
