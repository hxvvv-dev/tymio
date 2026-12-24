'use client';
import {useI18n} from '@/components/language-provider';

import {useEffect,useState} from 'react';
import {EventNotePreference} from './event-notes';

type Config={
 pushReady:boolean;
 emailReady:boolean;
 publicKey:string|null;
 preferences:{push_enabled:number;email_enabled:number};
};

type Device={
 state:'ready';
 permission:NotificationPermission;
 pushSupported:boolean;
 subscription:'present'|'expired'|'absent';
}|{state:'checking'|'unsupported'|'unavailable'};

function isExpired(subscription:PushSubscription){
 return subscription.expirationTime!==null&&subscription.expirationTime<=Date.now();
}

async function readDevice():Promise<Device>{
 if(!('Notification' in window)||!('serviceWorker' in navigator))return {state:'unsupported'};
 try{
  const registration=await navigator.serviceWorker.getRegistration('/');
  const subscription=await registration?.pushManager?.getSubscription();
  return {
   state:'ready',
   permission:Notification.permission,
   pushSupported:'PushManager' in window,
   subscription:subscription?(isExpired(subscription)?'expired':'present'):'absent',
  };
 }catch{
  return {state:'unavailable'};
 }
}

function describeDevice(device:Device){
 if(device.state!=='ready'){
  if(device.state==='checking')return 'Vérification de cet appareil…';
  if(device.state==='unsupported')return 'Ce navigateur ne peut pas afficher les notifications de Tymio.';
  return 'Impossible de vérifier les notifications sur cet appareil.';
 }
 if(device.permission==='denied')return 'Les notifications sont bloquées sur cet appareil. Autorisez-les dans les réglages du navigateur.';
 if(device.permission==='default')return 'Ce navigateur attend votre autorisation pour afficher les notifications.';
 if(!device.pushSupported)return 'Les notifications sont autorisées. Les rappels à distance nécessitent un navigateur compatible.';
 if(device.subscription==='expired')return 'La souscription de ce navigateur a expiré. Réinscrivez cet appareil pour recevoir vos rappels.';
 if(device.subscription==='present')return 'Les notifications sont autorisées et ce navigateur possède une souscription.';
 return 'Les notifications sont autorisées. Inscrivez cet appareil pour recevoir les rappels de votre compte.';
}

async function allowNotifications(){
 if(Notification.permission==='granted')return;
 if(Notification.permission==='denied')throw new Error('Autorisez les notifications dans les réglages du navigateur.');
 if(await Notification.requestPermission()!=='granted')throw new Error('Le navigateur attend votre autorisation pour afficher les notifications.');
}

export function NotificationSettings({voiceNotes=false}:{voiceNotes?:boolean}){
 const {t}=useI18n();
 const [config,setConfig]=useState<Config|null>(null);
 const [configError,setConfigError]=useState('');
 const [device,setDevice]=useState<Device>({state:'checking'});
 const [busy,setBusy]=useState(false);
 const [message,setMessage]=useState('');

 useEffect(()=>{
  const abort=new AbortController();
  fetch('/api/notifications',{cache:'no-store',signal:abort.signal}).then(async response=>{
   if(!response.ok)throw new Error();
   const next:Config=await response.json();
   if(!abort.signal.aborted)setConfig(next);
  }).catch(()=>{
   if(!abort.signal.aborted)setConfigError("Les réglages de rappel du compte sont indisponibles.");
  });
  async function refreshDevice(){
   const next=await readDevice();
   if(!abort.signal.aborted)setDevice(next);
  }
  void refreshDevice();
  window.addEventListener('focus',refreshDevice);
  return ()=>{
   abort.abort();
   window.removeEventListener('focus',refreshDevice);
  };
 },[]);

 async function save(channel:'push'|'email',enabled:boolean,subscription?:PushSubscriptionJSON){
  const response=await fetch('/api/notifications',{
   method:'POST',
   headers:{'Content-Type':'application/json'},
   body:JSON.stringify({channel,enabled,subscription}),
  }).catch(()=>{throw new Error("Connexion interrompue. Réessayez.");});
  const next=await response.json().catch(()=>null) as (Config&{error?:string})|null;
  if(!response.ok||!next?.preferences)throw new Error(next?.error||"Impossible de modifier les rappels du compte.");
  setConfig(next);
 }

 async function run(action:()=>Promise<void>){
  setBusy(true);
  setMessage('');
  try{
   await action();
  }catch(error){
   setMessage(error instanceof Error?error.message:"Impossible de terminer cette action. Réessayez.");
  }finally{
   setDevice(await readDevice());
   setBusy(false);
  }
 }

 async function registerDevice(){
  if(!config?.pushReady||!config.publicKey)throw new Error("L’inscription nécessite une configuration serveur.");
  await allowNotifications();
  const registration=await navigator.serviceWorker.register('/sw.js');
  if(!registration.active)throw new Error("Tymio prépare les notifications sur cet appareil. Réessayez dans un instant.");
  const key=Uint8Array.from(atob(config.publicKey.replace(/-/g,'+').replace(/_/g,'/')),char=>char.charCodeAt(0));
  let subscription=await registration.pushManager.getSubscription();
  if(subscription&&isExpired(subscription)){
   await subscription.unsubscribe();
   subscription=null;
  }
  subscription??=await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
  await save('push',true,subscription.toJSON());
  setMessage("Cet appareil est inscrit pour les rappels du compte.");
 }

 async function testNotification(){
  await allowNotifications();
  const registration=await navigator.serviceWorker.getRegistration('/');
  if(!registration?.active)throw new Error("Tymio prépare les notifications sur cet appareil. Réessayez dans un instant.");
  await registration.showNotification(t("Tymio · Notification de test"),{
   body:t("Voici la notification de test de cet appareil."),
   icon:'/tymio-logo.png',
   tag:'tymio-local-notification-test',
   data:{url:'/'},
  });
  setMessage("Test local demandé. Vérifiez le centre de notifications de cet appareil.");
 }

 const canTest=device.state==='ready'&&device.permission!=='denied';
 const canRegister=canTest&&device.pushSupported&&config?.pushReady&&!!config.publicKey;
 return <>
  {voiceNotes&&<EventNotePreference/>}
  <section className="settings-card">
   <h2>{t("Rappels en arrière-plan")}</h2>
   <p>{t("Choisissez comment être averti lorsque Tymio est fermé.")}</p>
   <p>{t(describeDevice(device))}</p>
   {(device.state==='unsupported'||(device.state==='ready'&&!device.pushSupported))&&<a className="text-btn" href="/installer">{t("Guide d’installation de Tymio")}</a>}
   <p className="field-note">{t("Le test vérifie l’affichage local. La réception d’un rappel à distance se vérifie séparément.")}</p>
   <button type="button" className="btn" disabled={busy||!canTest} onClick={()=>void run(testNotification)}>{t("Tester sur cet appareil")}</button>
   {!config?<p role="status">{t(configError)||t("Chargement des réglages du compte…")}</p>:<>
    <p>{config.preferences.push_enabled?t("Les rappels sur appareil sont activés pour votre compte."):t("Les rappels sur appareil sont désactivés pour votre compte.")}</p>
    {!config.pushReady&&<p className="field-note">{t("Les rappels à distance nécessitent une configuration serveur.")}</p>}
    <div className="button-row">
     <button type="button" className="btn" disabled={busy||!canRegister} onClick={()=>void run(registerDevice)}>{device.state==='ready'&&device.subscription!=='absent'?t("Réinscrire cet appareil"):t("Inscrire cet appareil")}</button>
     {!!config.preferences.push_enabled&&<button type="button" className="btn" disabled={busy} onClick={()=>void run(async()=>{
      await save('push',false);
      setMessage("Les rappels sur appareil sont désactivés pour votre compte.");
     })}>{t("Désactiver les rappels sur tous les appareils")}</button>}
    </div>
    <p>{config.emailReady?t("Les e-mails de rappel sont facultatifs."):t("Les rappels par e-mail nécessitent une configuration serveur.")}</p>
    <button type="button" className="btn" disabled={busy||(!config.emailReady&&!config.preferences.email_enabled)} onClick={()=>void run(async()=>{
     const enabled=!config.preferences.email_enabled;
     await save('email',enabled);
     setMessage(enabled?"Les rappels par e-mail sont activés.":"Les rappels par e-mail sont désactivés.");
    })}>{config.preferences.email_enabled?t("Retirer mon accord pour les e-mails"):t("J’accepte les rappels par e-mail")}</button>
   </>}
   {message&&<p role="status">{t(message)}</p>}
  </section>
 </>;
}
