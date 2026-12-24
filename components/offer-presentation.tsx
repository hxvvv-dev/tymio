import Link from 'next/link';
import {MotionNumber} from './ui-transitions';
import {getServerI18n} from '@/lib/i18n-server';
import type {ReactNode} from 'react';
import {ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronDown} from 'lucide-react';
import {ThemeToggle} from '@/components/appearance';
import {OfferIllustration, OfferFilm} from './offer-illustrations';
import {OfferMotion} from '@/components/offer-motion';
import {formatOfferPrice} from '@/lib/saas-plans';
import '@/app/offer-presentation.css';
import '@/app/offer-tour.css';
import '@/app/offer-illustrations.css';

export type OfferInterval = 'month' | 'year';

type OfferTourStep = {
  id: string;
  label: string;
  title: string;
  description: string;
  details: readonly string[];
  art: ReactNode;
};

type OfferPresentationProps = {
  variant: 'pro' | 'business';
  name: string;
  route: string;
  interval: OfferInterval;
  title: [string, string];
  intro: string;
  status: string;
  benefitTitle: [string, string];
  benefitIntro: string;
  benefits: {title: string; description: string; art: ReactNode}[];
  story: {label: string; title: string; intro: string; steps: OfferTourStep[]};
  pricing: {
    monthlyCents: number;
    annualCents: number;
    tax: 'TTC' | 'HT';
    unit: string;
    note: string;
    features: readonly string[];
    action: {href: string; label: string};
  };
  questions: {question: string; answer: string}[];
  other: {href: string; label: string};
};

export async function OfferPresentation({
  variant, name, route, interval, title, intro, status,
  benefitTitle, benefitIntro, benefits, story, pricing, questions, other,
}: OfferPresentationProps) {
  const {t, intlLocale} = await getServerI18n();
  const annual = interval === 'year';
  const comparisonHref = annual ? '/decouvrir?interval=year#tarifs' : '/decouvrir#tarifs';
  const savings = pricing.monthlyCents * 12 - pricing.annualCents;
  const price = formatOfferPrice(annual ? pricing.annualCents : pricing.monthlyCents, intlLocale);

  return (
    <main className={`offer-page offer-page--${variant}`} data-motion="off">
      <noscript><style>{'.offer-page .offer-tour-stage{display:none}.offer-page .offer-tour-inline{display:grid}.offer-page .offer-tour-layout{display:block}.offer-page .offer-tour-step{min-height:0;display:grid}'}</style></noscript>
      <a className="offer-skip" href="#contenu-offre">{t('Aller au contenu')}</a>
      <header className="offer-nav offer-bound">
        <a className="offer-brand" href="/decouvrir" aria-label={t("Tymio, accueil")}>
          <img src="/tymio-logo.png" alt="" width="34" height="40"/>tymio<span>.</span>
        </a>
        <nav aria-label={t("Sur cette page")}>
          <a href="#avantages">{t('Avantages', 'Benefits')}</a>
          <a href="#video">{t('Vidéo', 'Video')}</a>
          <a href="#parcours">{t('Parcours', 'Tour')}</a>
          <a href="#tarif">{t('Tarif', 'Pricing')}</a>
        </nav>
        <div className="offer-nav-actions">
          <ThemeToggle/>
          <a className="offer-nav-back" href={comparisonHref}><ArrowLeft size={15}/> {t('Toutes les offres')}</a>
        </div>
      </header>

      <section className="offer-hero" id="contenu-offre" aria-labelledby="offer-title">
        <div className="offer-hero-copy">
          <p className="offer-kicker"><span/> {name}</p>
          <h1 id="offer-title">{title[0]} <em>{title[1]}</em></h1>
          <p className="offer-lead">{intro}</p>
          <div className="offer-hero-actions">
            <a className="offer-button offer-button--primary" href="#parcours">{t('Explorer le parcours')} <ArrowDown size={18}/></a>
            <a className="offer-inline" href="#tarif">{t('Voir le tarif')} <ArrowUpRight size={16}/></a>
          </div>
          <p className="offer-hero-status"><i aria-hidden="true"/>{status}</p>
        </div>
        <div className="offer-hero-art"><OfferIllustration variant={variant}/></div>
      </section>

      <section className="offer-benefits offer-bound" id="avantages" aria-labelledby="offer-benefits-title">
        <header className="offer-section-heading" data-offer-reveal>
          <div>
            <p className="offer-kicker"><span/> {t('01 · Ce que l’offre apporte')}</p>
            <h2 id="offer-benefits-title">{benefitTitle[0]} <em>{benefitTitle[1]}</em></h2>
          </div>
          <p>{benefitIntro}</p>
        </header>
        <div className="offer-benefit-grid">
          {benefits.map(benefit => <article className="offer-benefit" key={benefit.title} data-offer-reveal>
            <div className="offer-benefit-art">{benefit.art}</div>
            <div className="offer-benefit-body">
              <h3>{benefit.title}</h3>
              <p>{benefit.description}</p>
            </div>
          </article>)}
        </div>
      </section>

      <OfferFilm variant={variant} name={name}/>

      <section className="offer-tour offer-bound" id="parcours" aria-labelledby="offer-tour-title">
        <header className="offer-section-heading" data-offer-reveal>
          <div>
            <p className="offer-kicker"><span/> 02 · {story.label}</p>
            <h2 id="offer-tour-title">{story.title}</h2>
          </div>
          <p>{story.intro}</p>
        </header>
        <div className="offer-tour-tools">
          <nav className="offer-tour-links" aria-label={t("Étapes de la visite")}>
            {story.steps.map((step, index) => <a key={step.id} href={`#${step.id}`} data-offer-jump>
              <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{step.label}
            </a>)}
          </nav>
          <OfferMotion key={variant}/>
        </div>
        <div className="offer-tour-layout">
          <div className="offer-tour-steps">
            {story.steps.map((step, index) => <article key={step.id} id={step.id} className="offer-tour-step" data-offer-step data-offer-active={String(index === 0)}>
              <div className="offer-tour-step-copy">
                <p className="offer-tour-step-label"><span>{String(index + 1).padStart(2, '0')}</span>{step.label}</p>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
                <ul>{step.details.map(detail => <li key={detail}><Check size={15} aria-hidden="true"/><span>{detail}</span></li>)}</ul>
              </div>
              <div className="offer-tour-inline" data-offer-reveal aria-hidden="true">{step.art}</div>
            </article>)}
          </div>
          <div className="offer-tour-stage" aria-hidden="true">
            <div className="offer-tour-stage-header"><span><i/> {name} {t('· En pratique')}</span><ArrowDown size={16}/></div>
            <div className="offer-tour-screen">
              {story.steps.map((step, index) => <div key={step.id} className="offer-tour-scene" data-offer-scene data-offer-active={String(index === 0)}>{step.art}</div>)}
            </div>
            <div className="offer-tour-stage-footer">
              <span>{t('Données d’exemple')}</span>
              <div className="offer-tour-meter"><i/></div>
            </div>
          </div>
        </div>
      </section>

      <section className="offer-pricing offer-bound" id="tarif" aria-labelledby="offer-price-title">
        <div className="offer-price-copy" data-offer-reveal>
          <p className="offer-kicker"><span/> {t('03 · La formule')}</p>
          <h2 id="offer-price-title">{name},<br/><em>{t('à votre rythme.')}</em></h2>
          <ul>{pricing.features.map(feature => <li key={feature}><Check size={17} aria-hidden="true"/><span>{t(feature)}</span></li>)}</ul>
        </div>
        <div className="offer-price-card" data-offer-reveal>
          <nav aria-label={t("Période de facturation")} className="offer-period">
            <Link scroll={false} href={`${route}?interval=month#tarif`} aria-current={!annual ? 'true' : undefined}>{t('Mensuel')}</Link>
            <Link scroll={false} href={`${route}?interval=year#tarif`} aria-current={annual ? 'true' : undefined}>{t('Annuel')}</Link>
          </nav>
          <p className="offer-price-value" aria-live="polite" aria-atomic="true"><MotionNumber price value={price}/> <span>{t(pricing.tax)} / {annual ? t('an') : t('mois')}</span></p>
          <p className="offer-price-unit">{pricing.unit}</p>
          {savings > 0 && <p className="offer-savings">{t('L’annuel économise')} {formatOfferPrice(savings, intlLocale)} {t(pricing.tax)} {t('sur douze mensualités.')}</p>}
          <a className="offer-button offer-button--primary offer-buy" href={pricing.action.href}>{pricing.action.label} <ArrowRight size={18}/></a>
          <p className="offer-price-note">{pricing.note}</p>
        </div>
      </section>

      <section className="offer-faq offer-bound" aria-labelledby="offer-faq-title">
        <div data-offer-reveal><p className="offer-kicker"><span/> {t('Bon à savoir')}</p><h2 id="offer-faq-title">{t('Avant de vous lancer.')}</h2></div>
        <div className="offer-faq-list">{questions.map(({question,answer}) => (
          <details key={question}><summary>{question}<ChevronDown size={18} aria-hidden="true"/></summary><p>{answer}</p></details>
        ))}</div>
      </section>

      <footer className="offer-footer offer-bound">
        <a className="offer-inline" href={comparisonHref}><ArrowLeft size={16}/> {t('Comparer toutes les offres')}</a>
        <a className="offer-inline" href={other.href}>{other.label} <ArrowUpRight size={16}/></a>
      </footer>
    </main>
  );
}
