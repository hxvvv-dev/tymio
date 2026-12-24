import {getServerI18n} from '@/lib/i18n-server';
import {DiscoverTrail} from '@/components/discover-trail';
import {DiscoverFinale} from '@/components/discover-finale';
import {MarketingEntrance} from '@/components/marketing-entrance';
import {ThemeToggle} from '@/components/appearance';
import {ArrowRight,ArrowUpRight,Check,ShieldCheck,Monitor,Clock3,Undo2,LockKeyhole,ChevronDown} from 'lucide-react';
import {CalendarDays,CheckCheck,Users} from '@/components/animated-icons';
import {MarketingFilm} from '@/components/marketing-film';
import {MarketingPrice} from '@/components/marketing-demo';
import {OfferPreviews} from './offer-previews';
import {DiscoverFaq} from './faq';
import {MarketingScrollStory} from '@/components/marketing-scroll-story';
import {MarketingGuidedDemo} from '@/components/marketing-guided-demo';
import {MarketingMotion} from '@/components/marketing-motion';
import './marketing.css';
import './color-motion.css';
import './film-motion.css';
import './guided-demo.css';
import './product-story.css';
import './pricing.css';
import './entrance.css';
import './finish.css';
import './editorial-motion.css';
import './scroll-story.css';
import './faq.css';
import './dark-theme.css';
import './product-dark.css';
import './discover.css';
import './journey.css';
import './finale.css';
import {VoiceHero} from '@/components/voice-hero';
import './voice.css';
export async function generateMetadata() {
  const {t} = await getServerI18n();
  return {
    title: t('Tymio — Votre agenda, à vous et à plusieurs', 'Tymio — Your calendar, for yourself and the people you share it with'),
    description: t('Essayez le calendrier partagé et les tâches de Tymio. Découvrez comment Mio vous aide à trouver un créneau avec Pro et à suivre vos stocks en équipe avec Business.', 'Try the shared calendar and tasks in Tymio. See how Mio helps you find time with Pro and keep track of stock with your team in Business.'),
    robots:{index:true,follow:true},
  };
}
type DiscoverProps = {searchParams: Promise<{interval?: string | string[]}>};
export default async function Discover({searchParams}: DiscoverProps) {
  const {t} = await getServerI18n();
 const interval = (await searchParams).interval === 'year' ? 'year' : 'month';
 return <main className="marketing-page mk-color-story mk-product-story mk-editorial">
 <MarketingEntrance/>
 <a className="mk-skip" href="#contenu">{t('Aller au contenu')}</a>
 <header className="mk-nav" data-entry="nav">
  <a className="mk-brand" href="/decouvrir" aria-label={t("Tymio, accueil")}><img src="/tymio-logo.png" width={44} height={52} alt=""/>tymio<span>.</span></a>
  <nav aria-label={t("Navigation principale")}>
   <a href="#fonctionnalites">{t('Le quotidien', 'Daily life')}</a>
   <a href="#formules">{t('Pro et Business', 'Pro & Business')}</a>
   <a href="#le-film">{t('La démo')}</a>
   <a href="#mio">{t('Avec Mio')}</a>
  </nav>
  <div><ThemeToggle/><a className="mk-login" href="/connexion">{t('Se connecter')}</a><a className="mk-button mk-button-primary mk-nav-signup" href="#tarifs">{t('Voir les tarifs', 'See pricing')} <ArrowUpRight size={15}/></a></div>
 </header>
 <div className="voice-track">
 <section className="mk-hero mk-color-hero ambient-motion" id="contenu">
  <div className="mk-hero-copy"><p className="mk-eyebrow mk-chapter-label" data-entry="eyebrow"><span className="mk-chapter-number" aria-hidden="true">01</span> {t('Bienvenue sur Tymio', 'Welcome to Tymio')}</p>
   <h1 data-scroll-title><span className="mk-entry-line"><span data-entry="title-first">{t('On fait quoi', 'What’s on')}</span></span><span className="mk-entry-line"><span data-entry="title-last"><em>{t('demain ?', 'tomorrow?')}</em></span></span></h1>
   <p className="mk-lead" data-entry="lead">{t('La réunion de 9 h, le dossier à envoyer, le déjeuner en famille… Tymio réunit vos rendez-vous et vos tâches dans un même agenda. Avec Pro, demandez le programme à Mio, votre assistant vocal.', 'Your 9 am meeting, the file you need to send, lunch with the family… Tymio brings your appointments and tasks together in one calendar. With Pro, you can also ask Mio, your voice assistant, what’s coming up.')}</p>
   <div className="mk-hero-actions" data-entry="actions"><a href="#demo" className="mk-button mk-button-primary">{t('Essayer la démo', 'Try the demo')} <ArrowRight size={19}/></a><a href="#tarifs" className="mk-text-link">{t('Les tarifs', 'Pricing')} <ArrowUpRight size={17}/></a></div>
   <p className="mk-account-note" data-entry="note">{t('L’agenda et les tâches sont gratuits, sans carte bancaire.', 'Calendars and tasks are free. No card required.')}<br/>{t('Pilote privé en cours. Les inscriptions ouvriront plus tard.', 'Tymio is in a private pilot. Registration is not open yet.')}</p>
   <div className="mk-hero-foot" data-entry="trust"><span><Monitor size={16}/> {t('Sur ordinateur et mobile', 'On desktop and mobile')}</span><span><ShieldCheck size={16}/> {t('Mio attend votre accord', 'Mio waits for your approval')}</span></div>
  </div>
  <VoiceHero/>
  <div className="mk-hero-bottom"><a data-entry="scroll" href="#fonctionnalites">{t('Voir la journée', 'See the day')} <ChevronDown size={16}/></a></div>
 </section>
 </div>
 <MarketingMotion/>
 <section id="fonctionnalites" className="mk-section mk-outcomes">
  <div className="mk-section-head" data-reveal><div><p className="mk-eyebrow mk-chapter-label"><span className="mk-chapter-number" aria-hidden="true">02</span> {t('Tymio Gratuit', 'Tymio Free')}</p><h2 data-scroll-title>{t('Un mercredi', 'A Wednesday')}<br/><em>{t('avec Tymio', 'with Tymio')}</em></h2></div></div>
  <div className="mk-outcome-grid">
   <article className="mk-outcome" data-reveal><div className="mk-outcome-top"><CalendarDays size={23}/><span>{t('AGENDA', 'CALENDAR')}</span></div><h3>{t('9 h, réunion d’équipe', '9 am, team meeting')}</h3><p>{t('Vous apportez le pain ce midi. En regardant votre agenda, vous voyez que vous avez le temps de passer à la boulangerie après la réunion.', 'You’re bringing the bread for lunch. A glance at your calendar shows you have time to stop at the bakery after the meeting.')}</p><div className="mk-benefit-calendar" aria-label={t("Illustration d’une journée : travail à 9 heures, déjeuner à midi trente")}><div><span>{t('VOTRE JOURNÉE')}</span><strong>{t('Mercredi 14')}</strong></div><span><time>09:00</time><b>{t('Point équipe')}<small>{t('Travail · 1 h')}</small></b></span><span><time>12:30</time><b>{t('Déjeuner ensemble')}<small>{t('Famille · 1 h')}</small></b></span></div></article>
   <article className="mk-outcome" data-reveal><div className="mk-outcome-top"><CheckCheck size={23}/><span>{t('TÂCHES', 'TASKS')}</span></div><h3>{t('10 h, le dossier est parti', '10 am, file sent')}</h3><p>{t('Vous cochez « Envoyer le dossier ». Il reste la présentation à préparer pour cet après-midi. Vous l’avez marquée comme prioritaire.', 'Tick off “Send the file”. You still have this afternoon’s presentation to prepare. You’ve flagged it as a priority.')}</p><div className="mk-benefit-tasks" aria-label={t("Illustration de tâches classées par priorité")}><span><i><Check size={13}/></i><s>{t('Envoyer le dossier')}</s><small>{t('Fait')}</small></span><span><i/><b>{t('Préparer la présentation')}</b><small>{t('Priorité')}</small></span><span><i/><b>{t('Passer à la boulangerie')}</b></span></div></article>
   <article className="mk-outcome" data-reveal><div className="mk-outcome-top"><Users size={23}/><span>{t('AGENDA PARTAGÉ', 'SHARED CALENDAR')}</span></div><h3>{t('12 h 30, tous à table', '12:30 pm, time for lunch')}</h3><p>{t('« C’était midi ou midi et demi ? » La réponse est dans le calendrier Famille. Chacun peut vérifier l’heure, sans remonter le fil des messages.', '“Was it noon or half past?” Everyone can check the family calendar instead of scrolling back through the group chat.')}</p><div className="mk-benefit-group" aria-label={t("Illustration d’un calendrier de famille")}><div><Users size={19}/><strong>{t('Calendrier Famille')}</strong><span>{t('Partagé')}</span></div><p><CalendarDays size={17}/><span><strong>{t('Déjeuner en famille')}</strong><small>{t('Mercredi 14 · 12 h 30', 'Wednesday 14th · 12:30 pm')}</small></span></p></div></article>
  </div>
 </section>
 <OfferPreviews interval={interval}/>
 <MarketingFilm/>
 <MarketingGuidedDemo/>
 <MarketingScrollStory/>
 <section className="mk-section mk-confidence" aria-labelledby="confidence-title">
  <div><h2 id="confidence-title">{t('Et si le programme change ?', 'What if plans change?')}</h2></div>
  <div className="mk-confidence-grid">
   <article><LockKeyhole size={21}/><h3>{t('Qui voit quoi ?', 'Who can see what?')}</h3><p>{t('Votre famille voit la nouvelle heure du déjeuner. Le rendez-vous chez le médecin reste dans votre agenda personnel.', 'Your family can see the new lunch time. Your doctor’s appointment stays in your personal calendar.')}</p></article>
   <article><Undo2 size={21}/><h3>{t('C’était prévu quand ?', 'When did that change?')}</h3><p>{t('Vous avez un doute sur un rendez-vous déplacé ? Consultez l’historique pour retrouver ce qui a changé.', 'Not sure if a meeting moved? Check the history to see what changed.')}</p></article>
   <article><Monitor size={21}/><h3>{t('Déjà en chemin ?', 'Already on your way?')}</h3><p>{t('Ouvrez Tymio sur votre téléphone pour vérifier l’heure. Vous pouvez aussi l’ajouter à votre écran d’accueil.', 'Open Tymio on your phone to check the time. You can also add it to your home screen.')}</p><a href="/installer">{t('Voir l’installation')} <ArrowUpRight size={14}/></a></article>
  </div>
 </section>
 <section id="tarifs" className="mk-section mk-pricing" aria-labelledby="tarifs-title">
  <div className="mk-pricing-heading mk-pricing-intro" data-reveal>
   <div><p className="mk-eyebrow mk-chapter-label"><span className="mk-chapter-number" aria-hidden="true">04</span> {t('Tarifs', 'Pricing')}</p><h2 id="tarifs-title" data-scroll-title>{t('Combien coûte', 'How much is')} <em>{t('Tymio ?', 'Tymio?')}</em></h2></div>
   <p>{t('Vous partagez un calendrier en famille ? La version gratuite suffit. Pro complète votre agenda personnel. Business est un abonnement distinct pour votre entreprise.', 'Shared calendars and tasks stay free. Pro is for one person. Business is a separate subscription for your company.')}</p>
  </div>
  <MarketingPrice initialInterval={interval}/>
  <div className="mk-pricing-reassurance"><span><LockKeyhole size={17}/> {t('Votre espace personnel')}</span><span><Clock3 size={17}/> {t('7 jours d’essai avec Pro', '7-day Pro trial')}</span><span><Undo2 size={17}/> {t('Annulation avant le premier paiement')}</span></div>
 </section>
 <DiscoverFaq/>
 <section id="commencer" className="trail-finale" aria-labelledby="trail-heading">
  <DiscoverTrail/>
  <div className="trail-copy" data-reveal>
    <h2 id="trail-heading">{t('Et demain,', 'How about a')}<br/><span>{t('une balade ?', 'walk tomorrow?')}</span></h2>
    <p>{t('Il vous reste une demi-heure avant le dîner. Avec Pro, Mio vous propose de la garder pour vous.', 'You have half an hour before dinner. With Pro, Mio suggests setting it aside for yourself.')}</p>
    <div className="trail-actions">
      <a href="#tarifs" className="mk-button">{t('Découvrir les offres')} <ArrowUpRight size={18} aria-hidden/></a>
      <a href="/connexion" className="mk-final-login">{t('Se connecter')} <ArrowRight size={16} aria-hidden/></a>
    </div>
  </div>
  <DiscoverFinale/>
 </section>
 <footer className="mk-footer"><a className="mk-brand" href="/decouvrir">tymio<span>.</span></a><p>{t('Votre agenda, à vous et à plusieurs.', 'Your calendar, for you and the people you share it with.')}</p><nav aria-label={t("Informations")}><a href="#tarifs">{t('Tarifs')}</a><a href="#questions">{t('Questions fréquentes')}</a><a href="/installer">Installation</a><a href="/confidentialite">{t('Confidentialité')}</a><a href="/connexion">{t('Se connecter')}</a><a href="/connexion?mode=signup">{t('Créer mon compte')}</a></nav><small>{t('Tymio · Pilote privé', 'Tymio · Private pilot')}</small></footer>
 </main>;}
