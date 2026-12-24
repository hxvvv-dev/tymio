'use client';
import {MotionNumber} from './ui-transitions';
import {useI18n} from '@/components/language-provider';
import {useState} from 'react';
import {ArrowUpRight,Building2,Check,ChevronLeft,ChevronRight} from 'lucide-react';
import {CalendarDays,CheckCheck,Users,Mic,Sparkles} from './animated-icons';
import {businessOffer} from '@/lib/enterprise-pricing';
import {saasPlans,billingPolicy,businessOfferName,proFeatures,formatOfferPrice} from '@/lib/saas-plans';

const examples=[
 {label:'Ma journée',icon:CalendarDays,question:'Garde-moi un moment pour courir après le travail.',answer:'Voici une proposition, à confirmer.',title:'Un peu de mouvement',time:'17:30 — 18:15',tag:'SPORT',className:'mint'},
 {label:'Mes priorités',icon:CheckCheck,question:'Aide-moi à faire de la place pour mon projet.',answer:'Une priorité, un créneau dédié.',title:'Avancer sur mon projet',time:'09:00 — 10:00',tag:'PERSONNEL',className:'lavender'},
 {label:'Ensemble',icon:Users,question:'Prépare un déjeuner dans notre calendrier de groupe.',answer:'Un moment partagé, au même endroit.',title:'Déjeuner en famille',time:'12:30 — 13:30',tag:'GROUPE',className:'peach'},
];
export function MarketingDemo(){
  const {t, locale} = useI18n();
 const [selected,setSelected]=useState(0),[done,setDone]=useState([true,false,false]);const current=examples[selected];
 return <div className="mk-demo" aria-label={t("Démonstration illustrative de Tymio")}>
  <div className="mk-demo-toolbar"><span><span className="mk-mini-logo">t.</span> {t('Mon espace')}</span><span className="mk-demo-badge">{t('DÉMO INTERACTIVE')}</span></div>
  <div className="mk-demo-tabs" aria-label={t("Choisir un exemple")}>{examples.map(({label,icon:Icon},i)=><button key={label} aria-pressed={selected===i} onClick={()=>setSelected(i)}><Icon size={16}/>{t(label)}</button>)}</div>
  <div className="mk-demo-view" key={selected}>
   <div className="mk-demo-heading"><div><small>{t('UN PEU DE CLARTÉ')}</small><strong>{selected===2?t('Les bons moments, ensemble.'):t('Votre journée prend forme.')}</strong></div><span><ChevronLeft size={14}/><ChevronRight size={14}/></span></div>
   {selected===0?<div><div className="mk-demo-days">{(locale==='en'?['M','T','W','T','F']:['L','M','M','J','V']).map((d,i)=><span key={i} data-active={i===2}>{d}<b>{12+i}</b></span>)}</div>
   <div className="mk-demo-grid"><div className="mk-hour"><span>09:00</span><span>12:00</span><span>15:00</span><span>18:00</span></div><div className="mk-event lavender"><small>{t('09:00 · Personnel')}</small><strong>{t('Une idée qui avance')}</strong></div><div className="mk-event peach"><small>{t('12:30 · Groupe')}</small><strong>{t('Déjeuner en famille')}</strong><span className="mk-avatars"><i>A</i><i>L</i><i>M</i></span></div><div className="mk-event mint"><small>17:30 · Sport</small><strong>{t('Du temps pour moi')}</strong></div></div></div>:selected===1?<div className="mk-demo-tasks" aria-label={t("Tâches de démonstration")}><div><span>{t('MES PRIORITÉS')}</span><strong>{done.filter(Boolean).length} {t('/ 3 terminées')}</strong></div>{['Envoyer le dossier','Avancer sur mon projet','Réserver un moment pour moi'].map((task,i)=><button key={task} aria-pressed={done[i]} onClick={()=>setDone(prev=>prev.map((v,j)=>i===j?!v:v))}><span>{done[i]&&<Check size={14}/>}</span><strong>{t(task)}</strong><small>{i===1?'09:00 — 10:00':i===2?'17:30 — 18:15':done[i]?t('Terminé'):t('À faire')}</small></button>)}<div className="mk-demo-progress"><span style={{width:`${done.filter(Boolean).length/3*100}%`}}/></div><small>{t('Cliquez sur une tâche pour essayer.')}</small></div>:<div className="mk-demo-group"><div className="mk-demo-family"><span className="mk-avatars"><i>A</i><i>L</i><i>M</i></span><span><strong>{t('Calendrier Famille')}</strong><small>{t('Un planning à partager')}</small></span><Users size={19}/></div><div className="mk-shared-event peach"><small>{t('DIMANCHE · 12:30 — 13:30')}</small><strong>{t('Déjeuner en famille')}</strong><span>{t('Les moments qui nous rassemblent.')}</span></div><div className="mk-shared-event lavender"><small>{t('LUNDI · 18:00 — 18:30')}</small><strong>{t('Préparer la semaine ensemble')}</strong></div><p><Check size={13}/> {t('Chacun retrouve le même planning.')}</p></div>}
   <div className="mk-demo-conversation" aria-live="polite"><div className="mk-demo-request"><Mic size={15}/><p>{locale==='en'?`“${t(current.question)}”`:`« ${current.question} »`}</p><span className="mk-wave" aria-hidden="true"><i/><i/><i/><i/><i/></span></div><div className="mk-demo-reply"><img src="/tymio-logo.png" width={48} height={48} alt="Mio"/><div><small>{t(current.answer)}</small><strong>{t(current.title)}</strong><span>{current.time} <b className={current.className}>{t(current.tag)}</b></span></div><Check size={18}/></div></div>
  </div><p className="mk-demo-note">{t('Exemple interactif · aucune donnée personnelle ni modification de votre agenda.')}</p>
 </div>;
}
export function MarketingPrice({initialInterval = 'month'}: {initialInterval?: 'month' | 'year'}) {
  const {t, intlLocale} = useI18n();
 const [annual,setAnnual]=useState(initialInterval === 'year');
 const plan=saasPlans.pro;
 const interval=annual?'year':'month';
 const period=annual?t('an'):t('mois');
 const businessAnnualSavings=businessOffer.monthlyCents*12-businessOffer.annualCents;
 return <div className="mk-offers" data-billing-period={interval}>
  <div className="mk-offers-toolbar"><p>{t('Comparez les tarifs au mois ou à l’année.', 'Compare monthly and annual prices.')}</p><div className="mk-billing-toggle" role="group" aria-label={t("Période de facturation")}><button aria-pressed={!annual} onClick={()=>setAnnual(false)}>{t('Mensuel')}</button><button aria-pressed={annual} onClick={()=>setAnnual(true)}>{t('Annuel')} <span>{t('Plus avantageux')}</span></button></div></div>
  <div className="mk-offers-grid">
   <article className="mk-price-card mk-price-free" aria-labelledby="price-free">
    <div className="mk-offer-index" aria-hidden="true"><span>01</span> {t('Personnel')}</div>
    <div className="mk-price-top"><h3 id="price-free">{t(saasPlans.free.name)}</h3><span className="mk-trial">{t('Sans carte')}</span></div>
    <p className="mk-plan-intro">{t('Pour organiser vos journées et partager un agenda.', 'Plan your day and share a calendar.')}</p>
    <p className="mk-price"><strong className="mk-price-amount">{t('0 €')}</strong><span className="mk-price-unit">{t('Gratuit à vie')}</span></p>
    <p className="mk-price-caption">{t('Aucune carte bancaire nécessaire.', 'No card required.')}</p>
    <ul>
     <li><Check size={17}/>{t('Calendriers personnels, partagés et professionnels')}</li>
     <li><Check size={17}/>{t('Rendez-vous, tâches, priorités et rappels')}</li>
     <li><Check size={17}/>{t('Notes privées saisies à la main')}</li>
    </ul>
    <a className="mk-button mk-button-primary" href="/connexion?mode=signup">{t('Commencer gratuitement')}<span className="mk-price-cta-arrow" aria-hidden="true"><ArrowUpRight size={17}/></span></a>
   </article>
   <article className="mk-price-card mk-price-pro" aria-labelledby="price-pro">
    <div className="mk-offer-index" aria-hidden="true"><span>02</span> {t('Avec Mio')}</div>
    <div className="mk-price-top"><h3 id="price-pro"><Sparkles size={20}/>{plan.name}</h3><span className="mk-trial">{billingPolicy.trialDays} {t('jours d’essai')}</span></div>
    <p className="mk-plan-intro">{t('Pour dicter vos rendez-vous et retrouver une pièce jointe.', 'Dictate appointments and find email attachments.')}</p>
    <p className="mk-price" aria-live="polite" aria-atomic="true"><MotionNumber price className="mk-price-amount" value={formatOfferPrice(annual?plan.annualCents:plan.monthlyCents, intlLocale)}/><span className="mk-price-unit"> {t('TTC /')} {period}</span></p>
    <p className="mk-price-caption">{annual?<>{t('Soit environ')} {formatOfferPrice(Math.round(plan.annualCents/12), intlLocale)}{t('/mois, facturés à l’année.')}<br/><strong>{formatOfferPrice(plan.monthlyCents*12-plan.annualCents, intlLocale)} {t('économisés par an par rapport au mensuel.')}</strong></>:<>{t('Ou')} {formatOfferPrice(plan.annualCents, intlLocale)}{t('/an avec la formule annuelle.')}</>}</p>
    <ul>{proFeatures.map(feature=><li key={feature}><Check size={17}/>{t(feature)}</li>)}</ul>
    <a className="mk-button mk-button-light" href={'/pro?interval='+interval}>{t('Découvrir')} {plan.name}<span className="mk-price-cta-arrow" aria-hidden="true"><ArrowUpRight size={17}/></span></a>
   </article>
   <article className="mk-price-card mk-price-business" aria-labelledby="price-business">
    <div className="mk-offer-index" aria-hidden="true"><span>03</span> {t('En équipe')}</div>
    <div className="mk-price-top"><h3 id="price-business"><Building2 size={20}/>{businessOfferName}</h3><span className="mk-trial">{t('Pilote')}</span></div>
    <p className="mk-plan-intro">{t('Pour gérer vos stocks et partager vos contacts en équipe.', 'Manage stock and share contacts with your team.')}</p>
    <p className="mk-price" aria-live="polite" aria-atomic="true"><MotionNumber price className="mk-price-amount" value={formatOfferPrice(annual?businessOffer.annualCents:businessOffer.monthlyCents, intlLocale)}/><span className="mk-price-unit"> {t(businessOffer.taxLabel)} / {period}</span></p>
    <p className="mk-price-caption">{t('Par espace Business.')}
     {annual&&businessAnnualSavings>0&&<><br/><strong>{formatOfferPrice(businessAnnualSavings, intlLocale)} {t(businessOffer.taxLabel)} {t('économisés par an par rapport au mensuel.')}</strong></>}
     {!annual&&<><br/>{t('Ou')} {formatOfferPrice(businessOffer.annualCents, intlLocale)} {t(businessOffer.taxLabel)}{t('/an avec la formule annuelle.')}</>}
    </p>
    <ul>
     <li><Check size={17}/>{t('Tableau de bord, catalogue et suivi des stocks')}</li>
     <li><Check size={17}/>{t('Fiches clients et fournisseurs')}</li>
     <li><Check size={17}/>{t('Accès par rôle et historique d’activité')}</li>
     <li><Check size={17}/>{t('Mio Business pour suivre les stocks et le réapprovisionnement')}</li>
     <li><Check size={17}/>{t('Import, export, sauvegarde et transmission de l’espace')}</li>
    </ul>
    <a className="mk-button mk-button-primary" href={'/entreprise?interval='+interval}>{t('Découvrir Tymio Business')}<span className="mk-price-cta-arrow" aria-hidden="true"><ArrowUpRight size={17}/></span></a>
   </article>
  </div>
  <p className="mk-offer-terms">{t('Le premier abonnement Pro prévoit')} {billingPolicy.trialDays} {t('jours d’essai gratuit avec carte bancaire, puis le tarif choisi. Annulez avant la fin de l’essai pour éviter le premier paiement. Vous pouvez consulter la disponibilité de la souscription et le montant applicable dans votre espace Abonnement.')}</p>
  <p className="mk-offer-status">{t('La dictée dépend de votre navigateur. La disponibilité des connexions Gmail et Outlook et de la conversation IA dépend de leur configuration.')}</p>
 </div>;
}
