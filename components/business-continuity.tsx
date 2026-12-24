'use client';

import {useI18n} from '@/components/language-provider';
import {translateBrowser} from '@/lib/i18n';

import {useCallback,useEffect,useRef,useState,type FormEvent} from 'react';
import {AlertCircle,ArrowRight,ArrowRightLeft,Check,Clock3,Download,FileJson,FolderInput,Loader2,RefreshCw,ShieldCheck,Upload,Users} from 'lucide-react';
import {Pick} from '@/components/tempo-controls';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from '@/components/ui/dialog';
import {businessRoleLabels,type BusinessState} from '@/lib/business-domain';
import {businessRecoveryBackupSchema,recoveryBackupLimitBytes,type BusinessRecoveryBackup} from '@/lib/business-recovery-domain';
import type {BusinessTransfer} from '@/lib/business-transfer-domain';
import './business-continuity.css';

const transferEvent='tymio:business-transfer-updated';
class ContinuityError extends Error {
 constructor(message:string,readonly status=0){super(message);}
}

async function request<T>(url:string,signal:AbortSignal,body?:unknown):Promise<T>{
 const response=await fetch(url,{method:body===undefined?'GET':'POST',cache:'no-store',signal,headers:body===undefined?undefined:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 const data=await response.json().catch(()=>null) as (T&{error?:string})|null;
 if(!response.ok)throw new ContinuityError(response.status===401?translateBrowser('Votre session a expiré. Reconnectez-vous pour continuer.'):data?.error||translateBrowser('Cette action n’a pas pu être terminée. Réessayez.'),response.status);
 if(data===null)throw new ContinuityError(translateBrowser('La réponse du serveur est incomplète. Réessayez.'));
 return data;
}
const asError=(error:unknown)=>error instanceof ContinuityError?error:new ContinuityError(error instanceof Error?error.message:translateBrowser('Une erreur est survenue. Réessayez.'));
function ErrorMessage({error}:{error:ContinuityError|null}){
 const {t}=useI18n();
 return error?<div className="biz-form-error" role="alert"><AlertCircle size={16}/><div>{error.message}{error.status===401&&<a className="continuity-login" href="/connexion?next=%2Fbusiness">{t('Se reconnecter')}<ArrowRight size={13}/></a>}</div></div>:null;
}
function SuccessMessage({message}:{message:string}){return message?<p className="continuity-success" role="status"><Check size={16}/>{message}</p>:null;}
function downloadBackup(backup:BusinessRecoveryBackup){
 const url=URL.createObjectURL(new Blob([JSON.stringify(backup)],{type:'application/json'}));
 const link=document.createElement('a');link.href=url;link.download=translateBrowser('tymio-reprise-')+backup.company.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')+'-'+backup.exportedAt.slice(0,10)+'.json';
 document.body.appendChild(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),5000);
}
function dateLabel(intlLocale:string,value:string,timezone='Europe/Paris'){
 return new Intl.DateTimeFormat(intlLocale,{timeZone:timezone,dateStyle:'medium',timeStyle:'short'}).format(new Date(value));
}

/** The keyed body keeps a selected file and pending request within one workspace. */
export function BusinessRecoveryPanel({state,onRestored}:{state:BusinessState|null;onRestored:(companyId:string)=>Promise<void>}){
 if(state?.company&&state.company.role!=='owner')return null;
 return <RecoveryPanel key={(state?.user.id||'guest')+':'+(state?.company?.id||'welcome')} state={state} onRestored={onRestored}/>;
}

function RecoveryPanel({state,onRestored}:{state:BusinessState|null;onRestored:(companyId:string)=>Promise<void>}){
 const {t}=useI18n();
 const [open,setOpen]=useState(false),[downloading,setDownloading]=useState(false),[downloadError,setDownloadError]=useState<ContinuityError|null>(null),[notice,setNotice]=useState('');
 const alive=useRef(true),controller=useRef<AbortController|null>(null),lock=useRef(false),restoreButton=useRef<HTMLButtonElement|null>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;controller.current?.abort();};},[]);
 async function download(){
  if(lock.current||!state?.company)return;lock.current=true;setDownloading(true);setDownloadError(null);setNotice('');
  controller.current=new AbortController();
  try{
   const backup=await request<BusinessRecoveryBackup>('/api/business/recovery?companyId='+encodeURIComponent(state.company.id),controller.current.signal);
   if(!alive.current)return;
   const parsed=businessRecoveryBackupSchema.safeParse(backup);
   if(!parsed.success)throw new ContinuityError(t('La sauvegarde reçue est invalide. Aucun fichier n’a été téléchargé.'));
   downloadBackup(parsed.data);setNotice(t('Sauvegarde téléchargée. Conservez ce fichier dans un emplacement privé.'));
  }catch(error){if(alive.current&&(error as Error).name!=='AbortError')setDownloadError(asError(error));}
  finally{if(alive.current){lock.current=false;setDownloading(false);}}
 }
 return <section className="biz-card continuity-card" aria-label={t('Sauvegarde et reprise')}>
  <div className="biz-card-head"><div><h2>{t('Votre activité, à conserver')}</h2><p>{t('Une copie de reprise que vous gardez avec vous.')}</p></div><ShieldCheck size={19}/></div>
  <div className="biz-card-body continuity-body">
   <p>{t('Retrouvez votre catalogue, vos quantités en stock et vos contacts dans une nouvelle entreprise, à partir d’une sauvegarde Tymio.')}</p>
   <div className="continuity-scope"><span><Check size={13}/>{t('Catalogue et prix')}</span><span><Check size={13}/>{t('Stock et seuils')}</span><span><Check size={13}/>{t('Clients et fournisseurs')}</span></div>
   <div className="continuity-actions">
    {state?.company&&<button type="button" className="biz-btn" disabled={downloading} onClick={()=>void download()}>{downloading?<Loader2 size={15} className="biz-spin"/>:<Download size={15}/>} {downloading?t('Préparation…'):t('Télécharger une sauvegarde')}</button>}
    <button ref={restoreButton} type="button" className={'biz-btn'+(!state?.company?' is-primary':'')} disabled={downloading} onClick={()=>{setOpen(true);setNotice('');}}><FolderInput size={15}/>{t('Restaurer une copie')}</button>
   </div>
   <p className="continuity-note">{t('La reprise crée une entreprise distincte, sans remplacer vos données actuelles. Les membres, invitations et anciens historiques ne sont pas restaurés. Conservez aussi l’export des données JSON pour votre historique.')}</p>
   <ErrorMessage error={downloadError}/><SuccessMessage message={notice}/>
  </div>
  {open&&<RestoreDialog onClose={()=>setOpen(false)} onRestored={onRestored} onCloseFocus={()=>{if(restoreButton.current?.isConnected)restoreButton.current.focus();}}/>}
 </section>;
}

function RestoreDialog({onClose,onRestored,onCloseFocus}:{onClose:()=>void;onRestored:(companyId:string)=>Promise<void>;onCloseFocus:()=>void}){
 const {t,intlLocale}=useI18n();
 const [backup,setBackup]=useState<BusinessRecoveryBackup|null>(null),[filename,setFilename]=useState(''),[name,setName]=useState(''),[confirmed,setConfirmed]=useState(false),[reading,setReading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState<ContinuityError|null>(null),[restoredId,setRestoredId]=useState('');
 const alive=useRef(true),fileEpoch=useRef(0),controller=useRef<AbortController|null>(null),lock=useRef(false),requestId=useRef<string|null>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;fileEpoch.current++;controller.current?.abort();};},[]);
 async function read(file?:File){
  const epoch=++fileEpoch.current;setBackup(null);setFilename('');setName('');setConfirmed(false);setError(null);requestId.current=null;
  if(!file){setReading(false);return;}setReading(true);
  try{
   if(file.size>recoveryBackupLimitBytes)throw new ContinuityError(t('Le fichier dépasse 7,5 Mo. Choisissez une sauvegarde de reprise téléchargée depuis Tymio.'));
   const raw:unknown=JSON.parse(await file.text());if(!alive.current||fileEpoch.current!==epoch)return;
   const parsed=businessRecoveryBackupSchema.safeParse(raw);
   if(!parsed.success)throw new ContinuityError(t('Ce fichier n’est pas une sauvegarde de reprise valide. Utilisez « Télécharger une sauvegarde », et non l’export des données JSON.'));
   setBackup(parsed.data);setFilename(file.name);setName((parsed.data.company.name+t(' · Reprise')).slice(0,120));
  }catch(error){if(alive.current&&fileEpoch.current===epoch)setError(error instanceof SyntaxError?new ContinuityError(t('Le fichier ne contient pas un JSON valide.')):asError(error));}
  finally{if(alive.current&&fileEpoch.current===epoch)setReading(false);}
 }
 async function submit(event:FormEvent){
  event.preventDefault();if(lock.current||!backup||!confirmed||reading||restoredId)return;
  lock.current=true;setBusy(true);setError(null);requestId.current??=crypto.randomUUID();controller.current=new AbortController();
  try{
   const result=await request<{ok:true;companyId:string}>('/api/business/recovery',controller.current.signal,{action:'restore',requestId:requestId.current,name:name.trim(),backup});
   if(!alive.current)return;setRestoredId(result.companyId);
   await onRestored(result.companyId);if(alive.current)onClose();
  }catch(error){if(alive.current&&(error as Error).name!=='AbortError')setError(asError(error));}
  finally{if(alive.current){lock.current=false;setBusy(false);}}
 }
 const products=backup?.products||[],contacts=backup?.contacts||[],units=products.reduce((sum,p)=>sum+p.quantity,0),customers=contacts.filter(c=>c.kind==='customer').length;
 return <Dialog open onOpenChange={value=>{if(!value&&!busy&&!reading)onClose();}}><DialogContent className="biz-dialog continuity-dialog" showCloseButton={!busy&&!reading} onCloseAutoFocus={event=>{event.preventDefault();onCloseFocus();}} onPointerDownOutside={event=>{if(busy||reading)event.preventDefault();}} onEscapeKeyDown={event=>{if(busy||reading)event.preventDefault();}}>
  <DialogHeader><DialogTitle>{t('Restaurer une copie de votre activité')}</DialogTitle><DialogDescription>{t('Choisissez une sauvegarde, vérifiez son contenu, puis créez votre nouvel espace.')}</DialogDescription></DialogHeader>
  <form className="biz-form" onSubmit={submit}>
   <label className="biz-field"><span>{t('Fichier de sauvegarde Tymio')}</span><input className="biz-file-input" type="file" accept=".json,application/json" disabled={busy||reading||!!restoredId} onChange={event=>void read(event.target.files?.[0])}/><small>{t('Format de reprise Tymio · JSON · 7,5 Mo maximum')}</small></label>
   {reading&&<p className="continuity-progress" role="status"><Loader2 size={15} className="biz-spin"/>{t('Vérification de votre fichier…')}</p>}
   {backup&&<>
    <div className="continuity-backup-preview"><div className="continuity-file-title"><FileJson size={21}/><div><strong>{backup.company.name}</strong><span>{filename}</span></div></div><p>{t('Copie du')} {dateLabel(intlLocale,backup.exportedAt,backup.company.timezone)}</p><dl><div><dt>{t('Produits')}</dt><dd>{products.length.toLocaleString(intlLocale)}</dd></div><div><dt>{t('Unités en stock')}</dt><dd>{units.toLocaleString(intlLocale)}</dd></div><div><dt>{t('Clients')}</dt><dd>{customers.toLocaleString(intlLocale)}</dd></div><div><dt>{t('Fournisseurs')}</dt><dd>{(contacts.length-customers).toLocaleString(intlLocale)}</dd></div></dl><small>{t('Fiches archivées incluses · Devise EUR ·')} {backup.company.timezone}</small></div>
    <label className="biz-field"><span>{t('Nom de la nouvelle entreprise')}</span><input required minLength={2} maxLength={120} value={name} disabled={busy||!!restoredId} onChange={event=>{setName(event.target.value);setConfirmed(false);requestId.current=null;}}/><small>{t('Choisissez un nom différent des entreprises que vous dirigez déjà.')}</small></label>
    <p className="biz-form-hint">{t('Vous serez le seul membre du nouvel espace. Les quantités deviendront son stock de départ, avec des mouvements de reprise datés d’aujourd’hui. L’historique antérieur reste dans votre export JSON séparé.')}</p>
    <label className="continuity-confirm"><input type="checkbox" checked={confirmed} disabled={busy||!!restoredId} onChange={event=>setConfirmed(event.target.checked)}/><span>{t('Je souhaite créer une nouvelle entreprise avec ces données. Mes entreprises actuelles seront conservées.')}</span></label>
   </>}
   <ErrorMessage error={error}/>
   {restoredId&&<div className="continuity-success" role="status"><Check size={16}/><span>{t('La copie a été créée.')} <a href={'/business?company='+encodeURIComponent(restoredId)}>{t('Ouvrir l’entreprise restaurée')}</a></span></div>}
   <div className="biz-form-footer"><button type="button" className="biz-btn" disabled={busy||reading} onClick={onClose}>{t('Annuler')}</button><button type="submit" className="biz-btn is-primary" disabled={busy||reading||!backup||!confirmed||name.trim().length<2||!!restoredId}>{busy?<Loader2 size={15} className="biz-spin"/>:<Upload size={15}/>} {busy?t('Création de la copie…'):t('Créer l’entreprise restaurée')}</button></div>
  </form>
 </DialogContent></Dialog>;
}

function useTransferStatus(state:BusinessState){
 const [transfer,setTransfer]=useState<BusinessTransfer|null>(null),[loading,setLoading]=useState(false),[error,setError]=useState<ContinuityError|null>(null);
 const epoch=useRef(0),controller=useRef<AbortController|null>(null),companyId=state.company?.id;
 const refresh=useCallback(async()=>{
  const current=++epoch.current;controller.current?.abort();if(!companyId){setTransfer(null);return;}
  controller.current=new AbortController();setLoading(true);setError(null);
  try{
   const result=await request<{transfer:BusinessTransfer|null}>('/api/business/transfer?companyId='+encodeURIComponent(companyId),controller.current.signal);
   if(current===epoch.current)setTransfer(result.transfer);
  }catch(error){if(current===epoch.current&&(error as Error).name!=='AbortError'){setTransfer(null);setError(asError(error));}}
  finally{if(current===epoch.current)setLoading(false);}
 },[companyId]);
 useEffect(()=>{setTransfer(null);void refresh();const changed=(event:Event)=>{if((event as CustomEvent<{companyId:string}>).detail?.companyId===companyId)void refresh();};const focus=()=>void refresh();window.addEventListener(transferEvent,changed);window.addEventListener('focus',focus);return()=>{epoch.current++;controller.current?.abort();window.removeEventListener(transferEvent,changed);window.removeEventListener('focus',focus);};},[companyId,state,refresh]);
 return {transfer,loading,error,refresh};
}

export function BusinessTransferNotice({state,onOpenSettings}:{state:BusinessState;onOpenSettings:()=>void}){
 return <TransferNotice key={state.user.id+':'+(state.company?.id||'none')+':'+(state.company?.role||'none')} state={state} onOpenSettings={onOpenSettings}/>;
}
function TransferNotice({state,onOpenSettings}:{state:BusinessState;onOpenSettings:()=>void}){
 const {t}=useI18n();
 const {transfer}=useTransferStatus(state);
 if(!transfer||transfer.targetUserId!==state.user.id)return null;
 return <aside className="continuity-transfer-notice" aria-label={t('Transmission de direction en attente')}><span className="continuity-notice-icon"><ArrowRightLeft size={19}/></span><div><strong>{t('Une transmission de direction vous attend')}</strong><p>{t(`${transfer.fromName} vous propose de diriger ${state.company?.name}.`,`${transfer.fromName} has offered you ownership of ${state.company?.name}.`)}</p></div><button type="button" className="biz-btn" onClick={onOpenSettings}>{t('Examiner la demande')}<ArrowRight size={14}/></button></aside>;
}

export function BusinessTransferPanel({state,onChanged}:{state:BusinessState;onChanged:()=>Promise<void>}){
 if(!state.company)return null;
 return <TransferPanel key={state.user.id+':'+state.company.id+':'+state.company.role+':'+state.company.version} state={state} onChanged={onChanged}/>;
}
type TransferAction='request'|'accept'|'decline'|'cancel';
function TransferPanel({state,onChanged}:{state:BusinessState;onChanged:()=>Promise<void>}){
 const {t,intlLocale}=useI18n();
 const {transfer,loading,error:loadError,refresh}=useTransferStatus(state);
 const [action,setAction]=useState<TransferAction|null>(null),[actionTransferId,setActionTransferId]=useState<string|null>(null),[targetUserId,setTargetUserId]=useState(''),[confirmed,setConfirmed]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState<ContinuityError|null>(null),[notice,setNotice]=useState('');
 const alive=useRef(true),controller=useRef<AbortController|null>(null),lock=useRef(false),requestId=useRef<string|null>(null),trigger=useRef<HTMLButtonElement|null>(null);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;controller.current?.abort();};},[]);
 const owner=state.company!.role==='owner',recipient=transfer?.targetUserId===state.user.id,members=state.members.filter(member=>member.role!=='owner'&&member.userId!==state.user.id),target=members.find(member=>member.userId===targetUserId);
 const sameTransfer=!!transfer&&transfer.id===actionTransferId;
 function open(next:TransferAction,button:HTMLButtonElement){trigger.current=button;setAction(next);setActionTransferId(next==='request'?null:transfer?.id||null);setConfirmed(false);setError(null);setNotice('');if(next==='request'){setTargetUserId('');requestId.current=null;}}
 async function submit(event:FormEvent){
  event.preventDefault();if(lock.current||!action||!confirmed||(action==='request'&&!target)||(action!=='request'&&!sameTransfer))return;
  lock.current=true;setBusy(true);setError(null);controller.current=new AbortController();requestId.current??=crypto.randomUUID();
  const command=action==='request'?{action,companyId:state.company!.id,targetUserId,companyVersion:state.company!.version,requestId:requestId.current}:{action,companyId:state.company!.id,transferId:transfer!.id};
  try{
   await request('/api/business/transfer',controller.current.signal,command);if(!alive.current)return;
   setNotice(({request:t('Demande créée. Le collaborateur choisi doit maintenant l’accepter dans son espace.'),accept:t('La direction vous a été transmise. Vos accès ont été actualisés.'),decline:t('Vous avez refusé la demande. La direction reste inchangée.'),cancel:t('La demande de transmission a été annulée.')} as const)[action]);setAction(null);
   window.dispatchEvent(new CustomEvent(transferEvent,{detail:{companyId:state.company!.id}}));
   await onChanged();
  }catch(error){if(alive.current&&(error as Error).name!=='AbortError')setError(asError(error));}
  finally{if(alive.current){lock.current=false;setBusy(false);}}
 }
 if(!owner&&!transfer&&!loading&&!loadError&&!notice)return null;
 const titles:Record<TransferAction,string>={request:t('Proposer la direction de l’entreprise'),accept:t('Accepter la direction de l’entreprise'),decline:t('Refuser cette transmission'),cancel:t('Annuler la transmission')};
 const labels:Record<TransferAction,string>={request:t('Envoyer la demande'),accept:t('Accepter la direction'),decline:t('Refuser la demande'),cancel:t('Annuler la demande')};
 return <section className="biz-card continuity-card" aria-label={t('Transmission de la direction')}>
  <div className="biz-card-head"><div><h2>{t('Transmettre la direction')}</h2><p>{t('Une passation choisie, puis acceptée.')}</p></div><ArrowRightLeft size={19}/></div>
  <div className="biz-card-body continuity-body">
   {loading&&!transfer?<p className="continuity-progress" role="status"><Loader2 size={15} className="biz-spin"/>{t('Vérification des demandes…')}</p>:transfer?<>
    <div className="continuity-pending"><span className="continuity-status"><Clock3 size={14}/>{t('En attente d’acceptation')}</span><div className="continuity-handoff"><div><small>{t('Direction actuelle')}</small><strong>{transfer.fromName}</strong></div><ArrowRight size={17}/><div><small>{t('Direction proposée')}</small><strong>{transfer.targetName}</strong></div></div><p>{t('À accepter avant le')} {dateLabel(intlLocale,transfer.expiresAt,state.company!.timezone)}.</p></div>
    <p>{t('Après acceptation, le nouveau dirigeant gérera tous les accès. L’ancien dirigeant conservera le rôle de Responsable. Ses invitations encore inutilisées seront révoquées.')}</p>
    <div className="continuity-actions">{recipient?<><button type="button" className="biz-btn is-primary" disabled={busy||loading} onClick={event=>open('accept',event.currentTarget)}><Check size={15}/>{t('Accepter la direction')}</button><button type="button" className="biz-btn" disabled={busy||loading} onClick={event=>open('decline',event.currentTarget)}>{t('Refuser')}</button></>:owner&&<button type="button" className="biz-btn" disabled={busy||loading} onClick={event=>open('cancel',event.currentTarget)}>{t('Annuler la demande')}</button>}</div>
   </>:owner?<><p>{t('Choisissez un collaborateur déjà membre de votre entreprise. Vous gardez la direction jusqu’à son acceptation. La demande reste disponible pendant 48 heures.')}</p><button type="button" className="biz-btn" disabled={busy||loading||!!loadError||members.length===0} onClick={event=>open('request',event.currentTarget)}><Users size={15}/>{t('Choisir un nouveau dirigeant')}</button>{members.length===0&&<p className="continuity-note">{t('Invitez d’abord la personne depuis « Collaborateurs ». Elle devra rejoindre l’entreprise avant de pouvoir en prendre la direction.')}</p>}</>:null}
   <ErrorMessage error={loadError}/>{loadError&&<button type="button" className="biz-text-action" disabled={loading} onClick={()=>void refresh()}><RefreshCw size={14}/>{t('Réessayer')}</button>}
   {!action&&<ErrorMessage error={error}/>}<SuccessMessage message={notice}/>
  </div>
  {action&&<Dialog open onOpenChange={value=>{if(!value&&!busy)setAction(null);}}><DialogContent className="biz-dialog continuity-dialog" showCloseButton={!busy} onCloseAutoFocus={event=>{event.preventDefault();if(trigger.current?.isConnected)trigger.current.focus();}} onPointerDownOutside={event=>{if(busy)event.preventDefault();}} onEscapeKeyDown={event=>{if(busy)event.preventDefault();}}><DialogHeader><DialogTitle>{titles[action]}</DialogTitle><DialogDescription>{state.company!.name}</DialogDescription></DialogHeader>
   <form className="biz-form" onSubmit={submit}>
    {action==='request'?<><label className="biz-field"><span>{t('Nouveau dirigeant')}</span><Pick value={targetUserId} disabled={busy} onChange={value=>{setTargetUserId(value);setConfirmed(false);requestId.current=null;}} label={t('Choisir le nouveau dirigeant')} options={members.map(member=>({value:member.userId,label:member.name+' · '+t(businessRoleLabels[member.role])}))}/></label><p className="biz-form-hint">{t('La personne choisie recevra une demande dans son espace Tymio Business. Aucun e-mail n’est envoyé. Vous pourrez annuler la demande tant qu’elle n’est pas acceptée.')}</p><label className="continuity-confirm"><input type="checkbox" checked={confirmed} disabled={busy||!target} onChange={event=>setConfirmed(event.target.checked)}/><span>{t('Je souhaite proposer la direction à')} {target?.name||t('ce collaborateur')}{t('. Après son acceptation, je deviendrai Responsable et ne pourrai plus gérer les accès.')}</span></label></>:action==='accept'?<><p className="biz-form-hint">{t('Vous deviendrez dirigeant de cette entreprise et pourrez gérer ses membres, ses données et ses paramètres.')} {transfer?.fromName} {t('deviendra Responsable. Les invitations inutilisées de l’ancien dirigeant seront révoquées.')}</p><label className="continuity-confirm"><input type="checkbox" checked={confirmed} disabled={busy||!recipient} onChange={event=>setConfirmed(event.target.checked)}/><span>{t('J’accepte de prendre la direction de')} {state.company!.name}.</span></label></>:<><p className="biz-form-hint">{action==='decline'?t('La direction restera à son titulaire actuel. Aucune donnée ni aucun rôle ne sera modifié.'):t('Le destinataire ne pourra plus accepter cette demande. Vous conserverez la direction de l’entreprise.')}</p><label className="continuity-confirm"><input type="checkbox" checked={confirmed} disabled={busy} onChange={event=>setConfirmed(event.target.checked)}/><span>{action==='decline'?t('Je confirme le refus de cette transmission.'):t('Je confirme l’annulation de cette transmission.')}</span></label></>}
    {action!=='request'&&!sameTransfer&&<p className="biz-form-hint" role="status">{t('Cette demande n’est plus disponible ou a changé. Fermez cette fenêtre pour consulter l’état actuel.')}</p>}<ErrorMessage error={error}/><div className="biz-form-footer"><button type="button" className="biz-btn" disabled={busy} onClick={()=>setAction(null)}>{t('Retour')}</button><button type="submit" className="biz-btn is-primary" disabled={busy||!confirmed||(action==='request'&&!target)||(action!=='request'&&!sameTransfer)}>{busy&&<Loader2 size={15} className="biz-spin"/>}{busy?t('Enregistrement…'):labels[action]}</button></div>
   </form>
  </DialogContent></Dialog>}
 </section>;
}
