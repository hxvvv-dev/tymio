'use client';
import {Tick} from './ui-transitions';

import {useEffect, useRef, useState} from 'react';
import {Check, RotateCcw} from 'lucide-react';
import {useI18n} from './language-provider';
import {MioCompanion} from './mio-companion';

// A local, reversible example. It never uses the microphone or a workspace.
export function DiscoverFinale() {
  const {t} = useI18n();
  const card = useRef<HTMLDivElement>(null);
  const [booked, setBooked] = useState(false);

  useEffect(() => {
    const demo = card.current;
    const page = demo?.closest<HTMLElement>('.marketing-page');
    if (!demo || !page || !('IntersectionObserver' in window)) return;

    // Leave room to read the suggestion before confirming. The second threshold
    // prevents a small scroll bounce from immediately undoing the animation.
    const observer = new IntersectionObserver(entries => {
      if (page.dataset.userMotion !== 'running') return;
      for (const entry of entries) {
        if (!entry.rootBounds) continue;
        const below = entry.boundingClientRect.bottom - entry.rootBounds.bottom;
        if (below <= 1 && entry.isIntersecting) setBooked(true);
        else if (below >= entry.boundingClientRect.height * .3) setBooked(false);
      }
    }, {rootMargin: '0px 0px -64px', threshold: [0, .65, 1]});

    // MarketingMotion combines the page's pause control and reduced motion.
    const syncMotion = () => {
      observer.disconnect();
      if (page.dataset.userMotion === 'running') observer.observe(demo);
    };
    const settings = new MutationObserver(syncMotion);
    settings.observe(page, {attributes: true, attributeFilter: ['data-user-motion']});
    syncMotion();
    return () => {
      settings.disconnect();
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={card} className="trail-demo" data-booked={booked}>
      <div className="trail-reply">
        <MioCompanion />
        <div role="status" aria-atomic="true">
          <small>{t('Mio · Démo', 'Mio · Demo')}</small>
          <strong>{booked ? t('Balade ajoutée', 'Walk scheduled') : t('Une balade demain ?', 'A walk tomorrow?')}</strong>
          <span className="sr-only">{t('Demain de 17 h 30 à 18 h.', 'Tomorrow, 5:30 to 6 pm.')}</span>
        </div>
        <button type="button" onClick={() => setBooked(value => !value)}>
          {booked ? <RotateCcw size={15} aria-hidden /> : <Check size={16} aria-hidden />}
          {booked ? t('Rejouer', 'Replay') : t('Confirmer', 'Confirm')}
        </button>
      </div>
      <div className="trail-hours" aria-hidden="true">
        <span>17:00</span>
        <div><b>{booked && <Tick size={14} success />}17:30 – 18:00</b></div>
        <span>18:30</span>
      </div>
    </div>
  );
}
