'use client';
import {useI18n} from '@/components/language-provider';

import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,LoaderCircle} from 'lucide-react';
import {authReturnPath} from '@/lib/auth-return';
import {ThemeToggle} from './appearance';

type Mode = 'login' | 'signup' | 'reset' | 'password';
type AuthConfig = {ready:boolean;google:boolean;apple:boolean;pilot:boolean};
const titles = {
  login:'Se connecter à Tymio',
  signup:'Créer votre compte Tymio',
  reset:'Réinitialiser votre mot de passe',
  password:'Choisir un nouveau mot de passe',
};
const actions = {
  login:'Se connecter',
  signup:'Créer mon compte',
  reset:'Recevoir un lien',
  password:'Enregistrer le mot de passe',
};

export function AccountAccess() {
 const {t}=useI18n();
  const [mode,setMode] = useState<Mode>('login');
  const [config,setConfig] = useState<AuthConfig|null>(null);
  const [configError,setConfigError] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const [busy,setBusy] = useState(false);
  const [feedback,setFeedback] = useState<{text:string;error:boolean}|null>(null);
  const [invite,setInvite] = useState('');
  const [next,setNext] = useState('/');
  const heading = useRef<HTMLHeadingElement>(null);
  const focusHeading = useRef(false);

  useEffect(() => {
    const query = new URLSearchParams(location.search);
    const initialMode = query.get('mode');
    setNext(authReturnPath(query.get('next')));
    setInvite((query.get('invite')||'').slice(0,200));
    if (initialMode === 'signup' || initialMode === 'password' || initialMode === 'reset') setMode(initialMode);
    if (query.has('error')) setFeedback({text:t("Le lien de connexion est expiré ou invalide. Demandez un nouveau lien."),error:true});
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch('/api/auth',{cache:'no-store',signal:controller.signal});
        if (!response.ok) throw new Error();
        const data:AuthConfig = await response.json();
        if (typeof data.ready !== 'boolean') throw new Error();
        if (!controller.signal.aborted) setConfig(data);
      } catch {
        if (!controller.signal.aborted) setConfigError(true);
      }
    })();
    return () => controller.abort();
  }, [attempt]);

  useEffect(() => {
    if (focusHeading.current) {
      focusHeading.current = false;
      heading.current?.focus();
    }
  }, [mode]);

  function changeMode(value:Mode) {
    focusHeading.current = true;
    setMode(value);
    setFeedback(null);
  }

  async function send(data:Record<string,string>) {
    setBusy(true);
    setFeedback(null);
    try {
      const response = await fetch('/api/auth',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,next}),
      });
      const result = await response.json().catch(() => null) as {error?:string;url?:string;redirect?:string;message?:string}|null;
      if (!response.ok || !result) throw new Error(result?.error||t("Connexion indisponible."));
      if (result.url) {
        location.assign(result.url);
        return;
      }
      if (result.redirect) {
        location.assign(result.redirect==='/'&&invite?'/?invite='+encodeURIComponent(invite):result.redirect);
        return;
      }
      setFeedback({text:result.message||t("Action effectuée."),error:false});
    } catch (error) {
      setFeedback({text:error instanceof TypeError?t("La connexion est momentanément indisponible. Réessayez dans un instant."):(error as Error).message,error:true});
    } finally {
      setBusy(false);
    }
  }

  return <main className="account-page account-polish">
    <header>
      <a className="brand" href="/decouvrir"><img className="tymio-brand-logo" src="/tymio-logo.png" alt="" width={52} height={52}/>tymio.</a>
      <ThemeToggle/>
    </header>
    <section className="account-card" aria-labelledby="account-access-title">
      <p className="eyebrow">{t("Votre espace personnel")}</p>
      <h1 id="account-access-title" ref={heading} tabIndex={-1}>{t(titles[mode])}</h1>
      {configError ? <>
        <p className="account-error" role="alert">{t("La connexion est momentanément indisponible.")}</p>
        <button className="btn" onClick={() => {setConfigError(false);setAttempt(value=>value+1);}}>{t("Réessayer")}</button>
      </> : !config ? <p role="status">{t("Chargement des options de connexion…")}</p> : !config.ready ?
        <div className="account-notice">
          <p>{config.pilot?t("Les comptes Tymio sont en préparation. Vous pouvez continuer à utiliser votre calendrier pilote."):t("Les comptes Tymio sont momentanément indisponibles.")}</p>
          {config.pilot&&<div className="account-actions">
            <a className="btn primary" href={next}>{t("Ouvrir mon espace")}</a>
            <a className="btn" href={'/signin-with-chatgpt?return_to='+encodeURIComponent(invite?'/?invite='+invite:next)} target="_top">{t("Connexion au pilote")}</a>
          </div>}
        </div> : <>
          {mode==='signup'&&<p>{t("Les calendriers, les tâches et les notes privées sont accessibles gratuitement.")}</p>}
          {mode==='reset'&&<p>{t("Indiquez l’adresse e-mail de votre compte pour recevoir un lien de réinitialisation.")}</p>}
          <form aria-busy={busy} onSubmit={event => {
            event.preventDefault();
            const fields = Object.fromEntries(new FormData(event.currentTarget)) as Record<string,string>;
            void send({action:mode,...fields});
          }}>
            {mode==='signup'&&<label>{t("Votre prénom")}<input name="name" autoComplete="given-name" required maxLength={80}/></label>}
            {mode!=='password'&&<label>{t("Adresse e-mail")}<input name="email" type="email" autoComplete="email" required maxLength={254}/></label>}
            {mode!=='reset'&&<label>
              {t("Mot de passe")}
              <input name="password" type="password" autoComplete={mode==='login'?'current-password':'new-password'} required minLength={12} maxLength={128} aria-describedby={mode==='login'?undefined:'account-password-hint'}/>
              {mode!=='login'&&<small id="account-password-hint">{t("12 caractères minimum.")}</small>}
            </label>}
            <button className="btn primary" disabled={busy}>{busy&&<LoaderCircle className="spin" size={16} aria-hidden="true"/>}{busy?t("Un instant…"):t(actions[mode])}</button>
          </form>
          {mode==='login'&&<button className="account-link" disabled={busy} onClick={()=>changeMode('reset')}>{t("Mot de passe oublié ?")}</button>}
          {(mode==='login'||mode==='signup')&&(config.google||config.apple)&&<div className="account-providers">
            {config.google&&<button className="btn" disabled={busy} onClick={()=>void send({action:'oauth',provider:'google'})}>{t("Continuer avec Google")}</button>}
            {config.apple&&<button className="btn" disabled={busy} onClick={()=>void send({action:'oauth',provider:'apple'})}>{t("Continuer avec Apple")}</button>}
          </div>}
          <button className="account-link" disabled={busy} onClick={()=>changeMode(mode==='login'?'signup':'login')}>{mode==='login'?t("Pas encore de compte ? S’inscrire"):t("Retour à la connexion")}</button>
        </>}
      {feedback&&<p role={feedback.error?'alert':'status'} className={feedback.error?'account-error':'account-notice'}>{t(feedback.text)}</p>}
      <a className="account-back" href="/decouvrir"><ArrowLeft size={15} aria-hidden="true"/>{t("Découvrir Tymio")}</a>
    </section>
  </main>;
}
