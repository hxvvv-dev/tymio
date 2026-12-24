'use client';

import {Play} from 'lucide-react';
import {useRef, useState} from 'react';
import {useI18n} from '@/components/language-provider';

export function PromoVideo() {
  const {t} = useI18n();
  const player = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);
  const [failed, setFailed] = useState(false);

  async function play(button: HTMLButtonElement) {
    const video = player.current;
    if (!video) return;
    setFailed(false);
    if (document.activeElement === button) video.focus({preventScroll: true});
    try {
      if (video.error) video.load();
      await video.play();
    } catch {
      setFailed(true);
      if (document.activeElement === video) button.focus({preventScroll: true});
    }
  }

  return (
    <>
      <div className="film-frame">
        <video ref={player} playsInline tabIndex={started ? 0 : -1} controls={started} preload="none"
          poster="/media/tymio-site.jpg" src="/media/tymio-site.mp4"
          aria-label={t('Présentation de Tymio, voix française', 'Introducing Tymio, French audio')}
          onError={() => setFailed(true)}
          onPlaying={() => {setStarted(true); setFailed(false);}}>
          <track kind="subtitles" src="/media/tymio-site.fr.vtt" srcLang="fr" label="Français" />
          <track kind="subtitles" src="/media/tymio-site.en.vtt" srcLang="en" label="English" />
        </video>
        {!started && (
          <button type="button" className="film-cover" onClick={event => void play(event.currentTarget)}
            aria-label={t('Voir le film Tymio, 42 secondes, voix française', 'Watch the Tymio film, 42 seconds, French audio')}>
            <span className="film-title">Tymio<br/><span>{t('en action.', 'in action.')}</span></span>
            <span className="film-play">
              <Play aria-hidden fill="currentColor" size={18} />
              {t('Voir le film', 'Watch film')}
              <span>0:42</span>
            </span>
          </button>
        )}
      </div>
      {failed && <p role="status" className="film-error">{t(
        'Lecture indisponible. Vous pouvez télécharger le film ou lire sa transcription.',
        'Playback unavailable. Download the film or read the transcript.'
      )}</p>}
    </>
  );
}
