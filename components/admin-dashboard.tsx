'use client';
import {useI18n} from '@/components/language-provider';

import {useEffect,useState} from 'react';
import {ThemeToggle} from './appearance';

const labels:Record<string,string> = {
  users:'Utilisateurs',newUsers:'Nouveaux comptes',activeUsers:'Utilisateurs actifs',
  free:'Sans abonnement actif',premium:'Anciens abonnements Premium',pro:'Pro',trials:'Essais',
  mrrCents:'Revenu mensuel récurrent estimé',arrCents:'Revenu annuel récurrent estimé',
  churn:'Taux de désabonnement',aiCostCents:'Coût IA',analyzedEmails:'E-mails analysés',
  documents:'Documents indexés',storageBytes:'Stockage documentaire',mailboxes:'Boîtes connectées',
  processedEvents:'Événements Stripe traités',technicalErrors:'Erreurs techniques',
  failedSyncs:'Synchronisations échouées',
};

export function AdminDashboard() {
 const {t,intlLocale}=useI18n();
function metricValue(key:string,value:number|string|null|undefined) {
  if (typeof value!=='number') return value??t("Indisponible");
  if (key.endsWith('Cents')) return (value/100).toLocaleString(intlLocale,{style:'currency',currency:'EUR'});
  if (key==='storageBytes') return (value/1048576).toLocaleString(intlLocale,{maximumFractionDigits:2})+" "+t("Mo");
  return value.toLocaleString(intlLocale);
}

  const [data,setData] = useState<Record<string,number|string|null>|null>(null);
  const [error,setError] = useState<{message:string;status?:number}|null>(null);
  const [attempt,setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch('/api/admin',{cache:'no-store',signal:controller.signal});
        const payload = await response.json().catch(() => null) as Record<string,number|string|null>|null;
        if (controller.signal.aborted) return;
        if (response.ok&&payload) setData(payload);
        else setError({message:response.status===401?t("Connectez-vous pour consulter l’administration."):String(payload?.error||t("Tableau de bord indisponible.")),status:response.status});
      } catch {
        if (!controller.signal.aborted) setError({message:t("Tableau de bord momentanément indisponible.")});
      }
    })();
    return () => controller.abort();
  }, [attempt]);

  return <main className="account-page account-polish">
    <header><a className="brand" href="/">tymio.</a><ThemeToggle/></header>
    <section className="account-card account-card-wide" aria-labelledby="admin-title">
      <p className="eyebrow">{t("Espace de gestion")}</p>
      <h1 id="admin-title">{t("Administration Tymio")}</h1>
      <p>{t("Indicateurs agrégés sur les comptes, les abonnements et l’utilisation de Tymio.")}</p>
      {error ? <>
        <p className="account-error" role="alert">{t(error.message)}</p>
        {error.status===401 ? <a className="btn primary" href="/connexion">{t("Se connecter")}</a>
          : error.status!==403&&<button className="btn" onClick={()=>{setError(null);setAttempt(value=>value+1);}}>{t("Réessayer")}</button>}
      </> : data ? <>
        <dl className="account-metrics">
          {Object.entries(labels).map(([key,label])=><div key={key}>
            <dt>{t(label)}</dt><dd data-unavailable={data[key]==null?true:undefined}>{metricValue(key,data[key])}</dd>
          </div>)}
        </dl>
        {data.note&&<p><small>{t(String(data.note))}</small></p>}
      </> : <p role="status">{t("Vérification des droits et chargement des indicateurs…")}</p>}
      <a className="account-back" href="/">{t("Retour au calendrier")}</a>
    </section>
  </main>;
}
