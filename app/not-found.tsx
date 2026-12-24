'use client';
import {useI18n} from '@/components/language-provider';
import {ArrowRight, CalendarDays} from 'lucide-react';
import './not-found.css';

export default function NotFound() {
 const {t}=useI18n();
  return (
    <main className="tymio-not-found">
      <section className="tymio-not-found-card" aria-labelledby="not-found-title">
        <a className="tymio-not-found-brand" href="/decouvrir" aria-label={t("Tymio, accueil")}>
          <img src="/tymio-logo.png" width={34} height={40} alt=""/>tymio<span>.</span>
        </a>
        <p className="tymio-not-found-label">{t("Erreur 404")}</p>
        <h1 id="not-found-title">{t("Page introuvable")}</h1>
        <p className="tymio-not-found-description">{t("Vérifiez l’adresse ou reprenez depuis votre calendrier ou la page Découvrir.")}</p>
        <nav aria-label={t("Retrouver votre chemin")}>
          <a className="tymio-not-found-primary" href="/"><CalendarDays size={17} aria-hidden="true"/> {t("Ouvrir mon calendrier")}</a>
          <a href="/decouvrir">{t("Découvrir Tymio")} <ArrowRight size={16} aria-hidden="true"/></a>
        </nav>
      </section>
    </main>
  );
}
