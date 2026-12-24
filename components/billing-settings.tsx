'use client';
import {useI18n} from '@/components/language-provider';
import {useEffect,useRef,useState} from 'react';
import {CircleCheck, LockKeyhole} from 'lucide-react';
import {DistortionWave} from 'distortion-waves';
import {MotionNumber} from './ui-transitions';
import {ThemeToggle} from './appearance';
import {businessOfferName,formatOfferPrice,proFeatures,saasPlans} from '@/lib/saas-plans';
import {subscriptionConfirmed} from '@/lib/onboarding';
import '@/app/account-polish.css';

// Keep checkout navigation independent of canvas support and animation callbacks.
const paymentWave = {
 palette: 'ocean',
 resolution: 1.5,
 // Keep the offer and its price as live, legible text under the wave.
 capture: false,
 waveStyle: {
  anticipation: .09, travel: .86, linger: 0, rimFade: .64,
  hairlineLinger: .07, hairlineFade: .54, particleLife: .55,
  amplitude: 17, pull: 12, blur: 9, particleCount: 30,
 },
} as const;

type Period='month'|'year';
type State={
 testMode:boolean;
 priceChecks:Record<Period,{available:boolean;notice:string}>;
 trialDays:number;
 canManage:boolean;
 access:{plan:string;paid:boolean;status:string;expires:string|null};
 subscription:{cancel_at_period_end:number}|null;
};

export function BillingSettings(){
 const {t,intlLocale}=useI18n();
 const [state,setState]=useState<State|null>(null);
 const [message,setMessage]=useState('');
 const [loadError,setLoadError]=useState(false);
 const [signedOut,setSignedOut]=useState(false);
 const [pending,setPending]=useState<'checkout'|'portal'|null>(null);
 const busy=pending!==null;
 const checkoutButton=useRef<HTMLButtonElement>(null);
 const [redirect,setRedirect]=useState<{url:string;at:number}|null>(null);
 useEffect(()=>{
  if(!redirect)return;
  const timer=setTimeout(()=>location.assign(redirect.url),Math.max(0,redirect.at-performance.now()));
  return()=>clearTimeout(timer);
 },[redirect]);
 const [checkoutReturn,setCheckoutReturn]=useState(false);
 const [verification,setVerification]=useState<'idle'|'checking'|'waiting'|'confirmed'>('idle');
 const [retry,setRetry]=useState(0);
 const [interval,setInterval]=useState<Period>('month');

 useEffect(()=>{
  const params=new URLSearchParams(window.location.search);
  if(retry===0&&params.get('interval')==='year')setInterval('year');
  const returning=params.get('checkout')==='success';
  setCheckoutReturn(returning);
  setVerification(returning?'checking':'idle');
  setMessage('');
  setLoadError(false);
  setSignedOut(false);
  let active=true,attempts=0,timer:ReturnType<typeof setTimeout>|undefined;
  const controller=new AbortController();
  const refresh=async()=>{
   try{
    const response=await fetch('/api/billing',{cache:'no-store',signal:controller.signal});
    const data=await response.json().catch(()=>null) as (State&{error?:string})|null;
    if(!active)return;
    if(response.status===401){setState(null);setSignedOut(true);setVerification('waiting');return;}
    if(!response.ok||!data)throw new Error(data?.error||t("Abonnement indisponible."));
    setState(data);
    if(returning&&subscriptionConfirmed(data.access)){
     setVerification('confirmed');
     timer=setTimeout(()=>window.location.replace('/'),1200);
     return;
    }
    if(returning){
     if(++attempts<15)timer=setTimeout(()=>void refresh(),2000);
     else setVerification('waiting');
    }
   }catch(error){
    if(active){
     setMessage(error instanceof TypeError?t("L’abonnement est momentanément indisponible."):(error as Error).message);
     setLoadError(true);
     if(returning)setVerification('waiting');
    }
   }
  };
  void refresh();
  return()=>{active=false;controller.abort();if(timer)clearTimeout(timer);};
 },[retry]);

 async function action(kind:'checkout'|'portal'){
  if(busy)return;
  const started=performance.now();
  setPending(kind);
  setMessage('');
  try{
   const response=await fetch('/api/billing',{
    method:'POST',
    headers:{'Content-Type':'application/json'},
    body:JSON.stringify({action:kind,plan:'pro',interval}),
   });
   const data=await response.json().catch(()=>null) as {url?:string;error?:string}|null;
   if(!response.ok||!data?.url)throw new Error(data?.error||t("Impossible d’ouvrir Stripe."));
   const url=new URL(data.url);
   if(url.protocol!=='https:'||!['checkout.stripe.com','billing.stripe.com'].includes(url.hostname)){
    throw new Error(t("Adresse de paiement invalide."));
   }
   const animate=kind==='checkout' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
   setRedirect({url:url.href,at:animate?started+650:started});
  }catch(error){
   setMessage(error instanceof TypeError?t("Impossible d’ouvrir Stripe. Réessayez dans un instant."):(error as Error).message);
   setPending(null);
  }
 }

 const plan=saasPlans.pro;
 const price=interval==='year'?plan.annualCents:plan.monthlyCents;
 const period=interval==='year'?t("an"):t("mois");
 const priceCheck=state?.priceChecks?.[interval];
 const confirmed=verification==='confirmed';
 const currentOffer=state?.access.paid?plan.name:saasPlans.free.name;

 return <main className="account-page account-polish">
  <header><a className="brand" href="/">tymio.</a><ThemeToggle/></header>
  <section className="account-card account-card-billing" aria-labelledby="billing-title">
   <p className="eyebrow">{t("Offre et facturation")}</p>
   <h1 id="billing-title">{t("Mon abonnement")}</h1>
   {checkoutReturn&&!signedOut&&<div className="billing-welcome" role="status">
    <DistortionWave {...paymentWave} className="payment-wave payment-return" type="center"
      revealed={confirmed} revealedContent={
       <div className="payment-status">{confirmed&&<>
        <CircleCheck size={30} aria-hidden="true"/>
        <strong>{state?.access.status==='trialing'
         ?t("Votre essai est activé","Your trial is active")
         :t("Votre abonnement est actif","Your subscription is active")}</strong>
       </>}</div>
      }>
     <div className="payment-status">
      <strong>{verification==='waiting'?t("La confirmation prend un peu plus de temps."):t("Votre espace se prépare…")}</strong>
      <p>{verification==='waiting'?t("Vos droits sont en cours de confirmation. Vous pouvez réessayer ou retrouver votre calendrier."):t("Nous vérifions l’activation de votre abonnement.")}</p>
     </div>
    </DistortionWave>
    {verification==='waiting'&&<button className="btn" onClick={()=>setRetry(n=>n+1)}>{t("Vérifier à nouveau")}</button>}
    <a href="/">{t("Retrouver mon calendrier")}</a>
   </div>}
   {state&&<>
    <p className="account-notice">{t("Offre actuelle")} <strong>{t(currentOffer)}</strong>{state.access.paid&&state.access.plan==='premium'?" "+t("· Abonnement historique"):''}{state.access.status==='trialing'?" "+t("· Essai en cours"):''}</p>
    {state.access.expires&&<p>{state.subscription?.cancel_at_period_end?t("Fin prévue le"):t("Droits valables jusqu’au")} {new Date(state.access.expires).toLocaleDateString(intlLocale)}.</p>}
   </>}
   <section className="account-panel" aria-labelledby="free-plan-title">
    <h2 id="free-plan-title">{t(saasPlans.free.name)}</h2>
    <p><strong>{formatOfferPrice(0,intlLocale)}</strong> {t("· Calendriers, tâches et notes privées saisies au clavier, sans carte bancaire.")}</p>
   </section>
   <section className="account-panel" aria-labelledby="pro-plan-title">
    <h2 id="pro-plan-title">{plan.name}</h2>
    <p><strong>{formatOfferPrice(plan.monthlyCents,intlLocale)} {t("TTC par mois")}</strong> {t("ou")} <strong>{formatOfferPrice(plan.annualCents,intlLocale)} {t("TTC par an")}</strong>{t(", par compte.")}</p>
    <p>{t("Tymio Pro reprend l’espace gratuit et ajoute ces fonctionnalités.")}</p>
    <ul>{proFeatures.map(feature=><li key={feature}>{t(feature)}</li>)}</ul>
    <p>{t("La dictée dépend de votre navigateur. La conversation IA et les connexions aux messageries dépendent de l’activation des services.")}</p>
    {state?.access.paid===false&&!checkoutReturn&&
    <DistortionWave {...paymentWave} className="payment-wave payment-checkout"
      revealed={pending==='checkout'} source={checkoutButton} revealedContent={
       <div className="payment-status">
        <LockKeyhole size={28} aria-hidden="true"/>
        <strong>{t("Ouverture de Stripe…")}</strong>
        <p>{plan.name} · {state.trialDays>0 && <>{state.trialDays} {t("jours d’essai, puis","trial days, then")} </>}
         {formatOfferPrice(price,intlLocale)} {t("TTC par")} {period}</p>
       </div>
      }>
     <div className="payment-review">
     <div role="group" aria-label={t("Période de facturation")} className="account-actions account-period">
      <button className={'btn'+(interval==='month'?' primary':'')} aria-pressed={interval==='month'} disabled={busy} onClick={()=>setInterval('month')}>{t("Mensuel ·")} {formatOfferPrice(plan.monthlyCents,intlLocale)}</button>
      <button className={'btn'+(interval==='year'?' primary':'')} aria-pressed={interval==='year'} disabled={busy} onClick={()=>setInterval('year')}>{t("Annuel ·")} {formatOfferPrice(plan.annualCents,intlLocale)}</button>
     </div>
     <div aria-live="polite" aria-atomic="true">{state.trialDays>0?<p>{state.trialDays} {t("jours d’essai pour un premier abonnement, puis")} <MotionNumber price value={formatOfferPrice(price,intlLocale)}/> {t("TTC par")} {period}. {t('Carte requise. Annulez avant la fin de l’essai pour éviter le premier paiement.','Card required. Cancel before the trial ends to avoid the first charge.')}</p>:<p><MotionNumber price value={formatOfferPrice(price,intlLocale)}/> {t("TTC par")} {period} {t("dès la souscription.")}</p>}</div>
     {state.testMode&&priceCheck?.available&&<p className="account-notice">{t("Mode test Stripe. Utilisez une carte de test Stripe.")}</p>}
     {priceCheck?.available
      ?<button ref={checkoutButton} className="btn primary" disabled={busy} onClick={()=>void action('checkout')}>{state.trialDays>0?t("Essayer")+" "+state.trialDays+" "+t("jours ·")+" "+plan.name:t("S’abonner à")+" "+plan.name}</button>
      :<p className="account-notice">{(priceCheck?.notice&&t(priceCheck.notice))||t("La souscription à Tymio Pro est en préparation.")}</p>}
     </div>
    </DistortionWave>}
    {pending==='checkout'&&<span role="status" className="sr-only">{t("Ouverture de Stripe…")}</span>}
    {state?.canManage&&!confirmed&&<button className="btn" disabled={busy} onClick={()=>void action('portal')}>{pending==='portal'?t("Ouverture de Stripe…"):t("Gérer mon abonnement")}</button>}
   </section>
   <p><a href="/entreprise">{t("Découvrir")} {businessOfferName}</a></p>
   {!state&&!message&&!signedOut&&!checkoutReturn&&<p role="status">{t("Chargement de votre abonnement…")}</p>}
   {signedOut&&<div className="account-notice"><p>{t("Connectez-vous pour consulter votre abonnement.")}</p><a className="btn primary" href="/connexion">{t("Se connecter")}</a></div>}
   {message&&<p className="account-error" role="alert">{t(message)}</p>}
   {loadError&&!checkoutReturn&&<button className="btn" onClick={()=>setRetry(value=>value+1)}>{t("Réessayer")}</button>}
   <nav className="account-footer" aria-label={t("Autres espaces Tymio")}>
    <a className="account-back" href="/compte">{t("Mon compte")}</a>
    <a className="account-back" href="/">{t("Retour au calendrier")}</a>
   </nav>
  </section>
 </main>;
}
