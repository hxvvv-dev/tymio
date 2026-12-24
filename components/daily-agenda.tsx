'use client';
import {Tick} from './ui-transitions';
import {useI18n} from '@/components/language-provider';
import {useEffect,useState} from 'react';
import {toast} from 'sonner';
import {api} from './tempo-controls';
import {ArrowDownWideNarrow,CalendarArrowUp,Info,Pencil,Plus} from 'lucide-react';
import {nextDay,type DailyEntry} from '@/lib/daily-domain';
type DailyState={day:string;timezone:string;entries:DailyEntry[];summary:string};
function englishSummary(entries:DailyEntry[]){
 const pending=entries.filter(entry=>!entry.done);
 const events=pending.filter(entry=>entry.source_kind==='event').length;
 const tasks=pending.filter(entry=>entry.source_kind==='task'||entry.source_kind==='manual').length;
 const documents=pending.filter(entry=>entry.source_kind==='document').length;
 const count=(n:number,noun:string)=>`${n} ${noun}${n===1?'':'s'}`;
 return `${count(events,'event')}, ${count(tasks,'task')} and ${count(documents,'document')} to review.`;
}
export function DailyAgenda({revision,onChanged,onDocument}:{revision:string;onChanged:()=>Promise<void>;onDocument:(id:string)=>void}){
 const {t,intlLocale,locale}=useI18n();
 const [data,setData]=useState<DailyState|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[title,setTitle]=useState(''),[editing,setEditing]=useState<string|null>(null),[draft,setDraft]=useState('');
 const [retry,setRetry]=useState(0);
 useEffect(()=>{
   let active=true;
   api('daily').then((result:DailyState)=>{
     if(active){setData(result);setError('');}
   }).catch((e:Error)=>{if(active)setError(e.message);});
   return ()=>{active=false;};
 },[revision,retry]);
 async function act(body:unknown){setBusy(true);try{setData(await api('daily',body));setError('');await onChanged();return true;}catch(e){toast.error(t((e as Error).message));setRetry(value=>value+1);return false;}finally{setBusy(false);}}
 const total=data?.entries.length??0;
 const completed=data?.entries.filter(entry=>entry.done).length??0;
 const percent=total?Math.round(completed/total*100):0;
 return <section className="daily-agenda" aria-busy={busy||(!data&&!error)} aria-label={t("Ma liste du jour")}>
   <header className="day-list-head">
     {data&&<div className="day-ring" data-complete={total>0&&completed===total} aria-hidden>
       <svg viewBox="0 0 56 56">
         <circle cx="28" cy="28" r="24"/>
         <circle cx="28" cy="28" r="24" pathLength="100" strokeDasharray="100" strokeDashoffset={100-percent}/>
       </svg>
       <span key={percent} className="motion-stat">{percent}%</span>
     </div>}
     <div>
       <h2>{t("Ma liste du jour")}</h2>
       <span role="status">{data?(total?completed+' '+t("sur")+' '+total+' '+t("terminés"):t("Aucune action en attente","Nothing pending")):
         !error&&t("Préparation de votre journée…")}</span>
     </div>
     <button type="button" className="day-icon" disabled={busy||!total} title={t("Réorganiser les priorités")}
       aria-label={t("Réorganiser les priorités")} onClick={()=>void act({action:'reorganize'})}>
       <ArrowDownWideNarrow size={18}/><span>{t("Réorganiser","Reorder")}</span>
     </button>
   </header>
   {error&&<p role="alert">{t(error)} <button className="text-btn" onClick={()=>setRetry(value=>value+1)}>{t("Réessayer")}</button></p>}
   {data&&<>
     <form className="day-compose" onSubmit={async e=>{
       e.preventDefault();
       if(!busy&&title.trim()&&await act({action:'add',title}))setTitle('');
     }}>
       <input aria-label={t("Nouvelle tâche du jour")} placeholder={t("Ajouter à ma liste…","Add to my list…")} value={title}
         maxLength={180} required onChange={e=>setTitle(e.target.value)}/>
       <button className="btn primary" aria-label={t("Ajouter")} disabled={busy||!title.trim()}><Plus size={18}/><span>{t("Ajouter")}</span></button>
     </form>
     <div className="day-list">{data.entries.map(entry=>{
       const isEditing=editing===entry.id;
       const tomorrow=entry.source_kind==='event'?t("Reporter à demain dans la liste uniquement","Move to tomorrow in this list only"):t("Demain");
       return <div className="day-row" data-done={!!entry.done} key={entry.id}>
         <label className="day-check">
           <input type="checkbox" aria-label={t("Terminer : ")+entry.title} checked={!!entry.done} disabled={busy}
             onChange={e=>void act({action:'update',id:entry.id,version:entry.version,done:e.target.checked})}/>
           <Tick size={14}/>
         </label>
         <div className="day-copy">
           {isEditing?<form onSubmit={async e=>{
             e.preventDefault();
             if(await act({action:'update',id:entry.id,version:entry.version,title:draft}))setEditing(null);
           }}>
             <input aria-label={t("Modifier le titre")} value={draft} maxLength={180} required onChange={e=>setDraft(e.target.value)}/>
             <button className="btn" disabled={busy}>{t("Enregistrer")}</button>
             <button type="button" className="text-btn" onClick={()=>setEditing(null)}>{t("Annuler")}</button>
           </form>:<strong>{entry.title}</strong>}
           <small>{entry.source_kind==='event'?t("Rendez-vous"):entry.source_kind==='document'?t("Document"):t("Tâche")}
             {entry.time?' · '+new Date(entry.time).toLocaleTimeString(intlLocale,{timeZone:data.timezone,hour:'2-digit',minute:'2-digit'}):''}
             {entry.priority==='high'&&!entry.done&&<b>{t("Prioritaire")}</b>}
           </small>
         </div>
         {!isEditing&&<div className="day-tools">
           {entry.source_kind==='document'&&<button className="text-btn" onClick={()=>onDocument(entry.source_id)}>{t("Ouvrir")}</button>}
           <button className="day-icon" title={t("Modifier")} aria-label={t("Modifier")+' · '+entry.title}
             disabled={busy} onClick={()=>{setEditing(entry.id);setDraft(entry.title);}}><Pencil size={15}/></button>
           <button className="day-icon" title={tomorrow} aria-label={t("Demain")+' · '+entry.title+(entry.source_kind==='event'?' · '+tomorrow:'')}
             disabled={busy||!!entry.done} onClick={()=>void act({action:'update',id:entry.id,version:entry.version,day:nextDay(data.day)})}>
             <CalendarArrowUp size={16}/><span>{t("Demain")}</span>
           </button>
         </div>}
       </div>;
     })}</div>
     {!total&&<p className="day-prompt">{t("Notez votre première priorité pour aujourd’hui.","Add your first priority for today.")}</p>}
     <details className="day-note">
       <summary><Info size={15} aria-hidden/>{t("Comment Mio organise ma liste","How Mio organizes my list")}</summary>
       <p>{locale==='en'?englishSummary(data.entries):data.summary}</p>
       <p>{t("Préparée à partir de vos rendez-vous, tâches et documents accessibles. Reporter un rendez-vous ici déplace seulement son entrée dans cette liste.")}</p>
     </details>
   </>}
 </section>;
}
