'use client';

import {ArrowDownToLine, ArrowRight, FileText} from 'lucide-react';
import {useI18n} from '@/components/language-provider';
import {PromoVideo} from './promo-video';

export function MarketingFilm() {
  const {t, locale} = useI18n();
  const transcript = t('Lire la transcription', 'Read the transcript');
  const download = t('Télécharger le film', 'Download the video');

  return (
    <section className="mk-section mk-presentation" id="le-film" aria-labelledby="film-heading">
      <h2 className="sr-only" id="film-heading">{t('Présentation de Tymio', 'Introducing Tymio')}</h2>
      <PromoVideo />
      <div className="film-actions">
        <a href="#demo">{t('Essayer la démo', 'Try the demo')} <ArrowRight size={17} aria-hidden /></a>
        <a href={`/media/tymio-site.${locale}.txt`} aria-label={transcript} title={transcript}>
          <FileText size={18} aria-hidden />
        </a>
        <a href="/media/tymio-site.mp4" download="Tymio.mp4" aria-label={download} title={download}>
          <ArrowDownToLine size={18} aria-hidden />
        </a>
      </div>
    </section>
  );
}
