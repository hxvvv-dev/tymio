'use client';
import {useI18n} from '@/components/language-provider';

import {useEffect,useState} from 'react';
import {ThemeToggle} from './appearance';

type Account = {email:string;name:string;emailConfirmed:boolean};
type LoadState = 'loading' | 'ready' | 'pilot' | 'unavailable' | 'signed-out' | 'failed';
type Action = 'profile' | 'logout' | 'delete';
const deletionConfirmation = 'SUPPRIMER MON COMPTE';

export function AccountSettings() {
 const {t}=useI18n();
  const [loadState,setLoadState] = useState<LoadState>('loading');
  const [attempt,setAttempt] = useState(0);
  const [busy,setBusy] = useState<Action|null>(null);
  const [account,setAccount] = useState<Account|null>(null);
  const [name,setName] = useState('');
  const [feedback,setFeedback] = useState<{text:string;error:boolean}|null>(null);
  const [deletionReady,setDeletionReady] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const options = {cache:'no-store',signal:controller.signal} as const;
    void (async () => {
      try {
        const response = await fetch('/api/auth',options);
        if (!response.ok) throw new Error();
        const config: {ready:boolean;pilot:boolean} = await response.json();
        if (controller.signal.aborted) return;
        if (!config.ready) {
          setLoadState(config.pilot?'pilot':'unavailable');
          return;
        }

        const profile = await fetch('/api/account',options);
        if (controller.signal.aborted) return;
        if (profile.status===401) {
          setLoadState('signed-out');
          return;
        }
        if (!profile.ok) throw new Error();
        const data: {account?:Account;deletionReady?:boolean} = await profile.json();
        if (controller.signal.aborted) return;
        if (!data.account) throw new Error();
        setAccount(data.account);
        setName(data.account.name);
        setDeletionReady(!!data.deletionReady);
        setLoadState('ready');
      } catch {
        if (!controller.signal.aborted) setLoadState('failed');
      }
    })();
    return () => controller.abort();
  }, [attempt]);

  async function act(action:Action) {
    if (action==='delete' && window.prompt(t("Cette suppression est irréversible. Saisissez SUPPRIMER MON COMPTE pour confirmer."))!==t(deletionConfirmation)) return;
    setBusy(action);
    setFeedback(null);
    try {
      const deleting = action==='delete';
      const response = await fetch(deleting?'/api/account':'/api/auth',{
        method:deleting?'DELETE':'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify(deleting?{confirmation:deletionConfirmation}:action==='profile'?{action,name}:{action}),
      });
      const data = await response.json().catch(()=>null) as {error?:string;message?:string;redirect?:string}|null;
      if (!response.ok || !data) throw new Error(data?.error||t("Impossible de terminer cette action. Réessayez dans un instant."));
      if (data.redirect || deleting) location.assign(data.redirect||'/connexion');
      else setFeedback({text:action==='profile'?t("Votre prénom a été enregistré."):data.message||t("Action effectuée."),error:false});
    } catch (error) {
      setFeedback({text:error instanceof TypeError?t("La connexion a été interrompue. Réessayez dans un instant."):(error as Error).message,error:true});
    } finally {
      setBusy(null);
    }
  }

  return <main className="account-page account-polish">
    <header><a className="brand" href="/">tymio.</a><ThemeToggle/></header>
    <section className="account-card" aria-labelledby="account-title">
      <p className="eyebrow">{t("Profil et sécurité")}</p>
      <h1 id="account-title">{t("Mon compte")}</h1>
      <p>{t("Personnalisez votre profil et gérez votre session Tymio.")}</p>
      {loadState==='loading'&&<p role="status">{t("Chargement de votre compte…")}</p>}
      {loadState==='failed'&&<>
        <p role="alert" className="account-error">{t("Le compte est momentanément indisponible.")}</p>
        <button className="btn" onClick={()=>{setLoadState('loading');setAttempt(value=>value+1);}}>{t("Réessayer")}</button>
      </>}
      {loadState==='signed-out'&&<div className="account-notice">
        <p>{t("Connectez-vous pour consulter votre compte.")}</p>
        <a className="btn primary" href="/connexion">{t("Se connecter")}</a>
      </div>}
      {loadState==='pilot'&&<p className="account-notice">{t("Le calendrier pilote utilise votre compte ChatGPT. Les comptes Tymio sont en préparation.")}</p>}
      {loadState==='unavailable'&&<p className="account-notice">{t("Les comptes Tymio sont momentanément indisponibles.")}</p>}
      {loadState==='ready'&&account&&<>
        <div className="account-panel">
          <h2>{t("Mon profil")}</h2>
          <p><strong>{t("Adresse e-mail")}</strong><br/>{account.email}<br/><small>{account.emailConfirmed?t("Adresse confirmée"):t("Adresse à confirmer")}</small></p>
          <form aria-busy={busy==='profile'} onSubmit={event=>{event.preventDefault();void act('profile');}}>
            <label>{t("Votre prénom")}<input name="name" value={name} onChange={event=>setName(event.target.value)} autoComplete="given-name" required maxLength={80} readOnly={busy!==null}/></label>
            <button className="btn primary" disabled={busy!==null}>{busy==='profile'?t("Enregistrement…"):t("Enregistrer mon prénom")}</button>
          </form>
        </div>
        <div className="account-panel">
          <h2>{t("Connexion")}</h2>
          <div className="account-actions">
            <button className="btn" disabled={busy!==null} onClick={()=>void act('logout')}>{busy==='logout'?t("Déconnexion…"):t("Se déconnecter")}</button>
            <a className="account-inline" href="/connexion?mode=reset">{t("Réinitialiser mon mot de passe")}</a>
          </div>
        </div>
        <div className="account-panel">
          <h2>{t("Supprimer mon compte Tymio")}</h2>
          <p>{t("Les calendriers que vous possédez, tâches, documents, connexions e-mail et préférences seront supprimés. Les membres perdront l’accès à vos calendriers partagés. Clôturez d’abord votre abonnement.")}</p>
          <p>{t("Si vous dirigez une entreprise Business, transmettez sa direction depuis les paramètres Business et attendez l’acceptation du destinataire avant de supprimer votre compte. La clôture d’une entreprise sans repreneur reste à organiser avec l’éditeur. Pour les autres membres, l’accès Business est retiré et les auteurs des mouvements conservés sont pseudonymisés.")}</p>
          {!deletionReady&&<p>{t("La suppression depuis cette page n’est pas encore disponible.")}</p>}
          <button className="btn account-danger" disabled={busy!==null||!deletionReady} onClick={()=>void act('delete')}>{busy==='delete'?t("Suppression en cours…"):t("Supprimer mon compte")}</button>
        </div>
      </>}
      {feedback&&<p role={feedback.error?'alert':'status'} className={feedback.error?'account-error':'account-notice'}>{t(feedback.text)}</p>}
      <nav className="account-footer" aria-label={t("Autres espaces Tymio")}>
        <a className="account-back" href="/">{t("Retour au calendrier")}</a>
        <a className="account-back" href="/business">{t("Ouvrir Tymio Business")}</a>
      </nav>
    </section>
  </main>;
}
