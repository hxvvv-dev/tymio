'use client';
import {useI18n} from '@/components/language-provider';
import {useState} from 'react';
import {toast} from 'sonner';
import {api} from './tempo-controls';
import {CalendarView} from './calendar-view';
import type {AppState,Item} from '@/lib/tempo-types';
export function ProfessionalCalendar({state,reload,onEdit,onCreate}:{state:AppState;reload:()=>Promise<void>;onEdit:(i:Item)=>void;onCreate:(id:string,day?:string,hour?:number)=>void}){
 const {t}=useI18n();
 const [anchor,setAnchor]=useState(new Date()),[view,setView]=useState('three-day'),[name,setName]=useState(''),[busy,setBusy]=useState(false);
 const calendars=state.calendars.filter(c=>c.shared||c.kind==='professional'),ids=new Set(calendars.map(c=>c.id));
 const writable=calendars.filter(c=>c.role==='owner');
 const items=state.items.filter(i=>ids.has(i.calendarId)&&(!i.assigneeIds?.length||i.assigneeIds.includes(state.user.id)));
 return <section><h2>{t("Mon planning professionnel")}</h2><p>{t("Vos calendriers professionnels et les événements collectifs ou attribués à votre compte. Chaque événement est conservé une seule fois dans son calendrier d’origine.")}</p><div className="filter-row">{writable.map(c=><button className="btn" key={c.id} onClick={()=>onCreate(c.id)}>{t("Ajouter dans")} {c.name}</button>)}</div><CalendarView state={state} items={items} anchor={anchor} setAnchor={setAnchor} view={view} setView={setView} onEdit={onEdit} onCreate={writable.length===1?(day,hour)=>onCreate(writable[0].id,day,hour):undefined}/><h3>{t("Créer mon calendrier professionnel")}</h3><form className="filter-row" onSubmit={async e=>{e.preventDefault();setBusy(true);try{await api('calendars',{action:'create',shared:false,kind:'professional',name});setName('');await reload();}catch(e){toast.error(t((e as Error).message));}finally{setBusy(false);}}}><input aria-label={t("Nom du calendrier professionnel")} required maxLength={80} value={name} onChange={e=>setName(e.target.value)} placeholder={t("Mon activité professionnelle")}/><button className="btn primary" disabled={busy}>{t("Créer")}</button></form></section>;
}
