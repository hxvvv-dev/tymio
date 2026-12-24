'use client';
import './workspace-mobile-controls.css';
import {useI18n} from '@/components/language-provider';
import {notificationTitle,notificationBody} from '@/lib/i18n/workspace';
import {useCallback,useEffect,useState} from 'react';
import {Bell} from '@/components/animated-icons';
import {toast} from 'sonner';
import {api} from './tempo-controls';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from './ui/dialog';
type Note={id:string;kind:string;title:string;body:string;item_id:string|null;invitation_token:string|null;read_at:string|null;created_at:string};
export function Inbox({onItem,onJoined}:{onItem:(id:string)=>void;onJoined:()=>Promise<void>}){
 const {t,intlLocale}=useI18n();
 const [open,setOpen]=useState(false),[notes,setNotes]=useState<Note[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const load=useCallback(async()=>{try{setNotes((await api('inbox')).notifications);setError('');}catch(e){setError((e as Error).message);}},[]);
 useEffect(()=>{void load();const timer=setInterval(()=>void load(),20000);return()=>clearInterval(timer);},[load]);
 async function read(n:Note){try{await api('inbox',{id:n.id});await load();}catch(e){toast.error(t((e as Error).message));}}
 const unread=notes.filter(n=>!n.read_at).length;
 return <><button className="icon-btn workspace-inbox" aria-label={t("Notifications, ")+unread+t(" non lues")} onClick={()=>{setOpen(true);void load();}}><Bell size={18} data-attention={notes.some(n=>!n.read_at)}/>{notes.some(n=>!n.read_at)&&<span key={unread} className="nav-count motion-stat">{unread}</span>}</button><Dialog open={open} onOpenChange={setOpen}><DialogContent className="mail-dialog"><DialogHeader><DialogTitle>{t("Notifications")}</DialogTitle><DialogDescription>{t("Invitations et changements dans vos groupes.")}</DialogDescription></DialogHeader>{error&&<p role="alert">{t(error)}</p>}{!notes.length&&!error&&<p>{t("Aucune notification pour le moment.")}</p>}{notes.map(n=><article className="daily-entry" key={n.id}><div><strong>{!n.read_at?'• ':''}{notificationTitle(n.title,t)}</strong><p>{notificationBody(n.body,n.kind,t,intlLocale)}</p><small>{new Date(n.created_at).toLocaleString(intlLocale)}</small></div>{n.kind==='invitation'&&n.invitation_token?<button className="btn" disabled={busy} onClick={async()=>{setBusy(true);try{await api('calendars',{action:'join',token:n.invitation_token});await read(n);await onJoined();setOpen(false);}catch(e){toast.error(t((e as Error).message));}finally{setBusy(false);}}}>{t("Rejoindre le groupe")}</button>:n.item_id&&n.kind!=='deleted'&&<button className="btn" onClick={()=>{void read(n);setOpen(false);onItem(n.item_id!);}}>{t("Ouvrir")}</button>}{!n.read_at&&<button className="text-btn" onClick={()=>void read(n)}>{t("Marquer comme lue")}</button>}</article>)}</DialogContent></Dialog></>;
}
