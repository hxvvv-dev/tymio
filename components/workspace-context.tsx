'use client';
import {useMotionTrack} from '@/hooks/use-motion-track';
import {useI18n} from '@/components/language-provider';
import {calendarLabel} from '@/lib/i18n/workspace';

import {ChevronLeft,ChevronRight,CalendarDays,CheckCheck,Clock3} from 'lucide-react';
import {localDate,occurrences,zonedISO,zonedInput,type AppState,type Item} from '@/lib/tempo-types';

function moveDay(date:string,days:number){
 const value=new Date(date+'T12:00:00Z');
 value.setUTCDate(value.getUTCDate()+days);
 return value.toISOString().slice(0,10);
}

export function WorkspaceMiniCalendar({anchor,timezone,onChoose,onMonth}:{
 anchor:Date;timezone:string;onChoose:(day:Date)=>void;onMonth:(day:Date)=>void;
}){
 const {t,intlLocale,locale}=useI18n();
 const dateTrack=useMotionTrack(localDate(anchor),'[data-selected]','date');
 const first=new Date(anchor.getFullYear(),anchor.getMonth(),1,12);
 const offset=(first.getDay()+6)%7;
 const days=Array.from({length:35+Number(new Date(anchor.getFullYear(),anchor.getMonth()+1,0).getDate()+offset>35)*7},(_,index)=>
  new Date(anchor.getFullYear(),anchor.getMonth(),1-offset+index,12));
 const today=zonedInput(new Date().toISOString(),timezone).slice(0,10);
 function month(direction:number){
  onMonth(new Date(anchor.getFullYear(),anchor.getMonth()+direction,1,12));
 }
 return <section className="workspace-mini-calendar" aria-label={t("Choisir une date")}>
  <header>
   <span>{anchor.toLocaleDateString(intlLocale,{month:'long',year:'numeric'})}</span>
   <div>
    <button type="button" aria-label={t("Mois précédent")} onClick={()=>month(-1)}><ChevronLeft size={15}/></button>
    <button type="button" aria-label={t("Mois suivant")} onClick={()=>month(1)}><ChevronRight size={15}/></button>
   </div>
  </header>
  <div className="workspace-mini-weekdays" aria-hidden="true">{(locale==='en'?['M','T','W','T','F','S','S']:['L','M','M','J','V','S','D']).map((day,index)=><span key={index}>{day}</span>)}</div>
  <div ref={dateTrack} className="workspace-mini-days">{days.map(day=><button type="button" data-sidebar-action key={localDate(day)}
   data-outside={day.getMonth()!==anchor.getMonth()||undefined}
   data-selected={localDate(day)===localDate(anchor)||undefined}
   aria-current={localDate(day)===today?'date':undefined}
   aria-label={day.toLocaleDateString(intlLocale,{dateStyle:'full'})}
   onClick={()=>onChoose(day)}>{day.getDate()}</button>)}</div>
 </section>;
}

export function WorkspaceContext({state,items,tasks,anchor,onChoose,onEdit,onTasks}:{
 state:AppState;items:Item[];tasks:Item[];anchor:Date;
 onChoose:(day:Date)=>void;onEdit:(item:Item,origin:HTMLElement)=>void;onTasks:()=>void;
}){
 const {t,intlLocale,locale}=useI18n();
 const timezone=state.settings.timezone;
 const now=new Date();
 const today=zonedInput(now.toISOString(),timezone).slice(0,10);
 const next=occurrences(items.filter(item=>item.kind==='event'),now,new Date(zonedISO(moveDay(today,14)+'T00:00',timezone)))
  .filter(item=>new Date(item.end!)>now)
  .sort((a,b)=>Date.parse(a.start!)-Date.parse(b.start!)).slice(0,3);
 const monday=new Date(anchor.getFullYear(),anchor.getMonth(),anchor.getDate()-(anchor.getDay()+6)%7,12);
 const weekStart=localDate(monday);
 const weekItems=occurrences(items.filter(item=>item.kind==='event'),
  new Date(zonedISO(weekStart+'T00:00',timezone)),new Date(zonedISO(moveDay(weekStart,7)+'T00:00',timezone)));
 const week=Array.from({length:7},(_,index)=>{
  const date=moveDay(weekStart,index);
  const from=Date.parse(zonedISO(date+'T00:00',timezone));
  const until=Date.parse(zonedISO(moveDay(date,1)+'T00:00',timezone));
  const minutes=weekItems.reduce((sum,item)=>sum+Math.max(0,Math.min(until,Date.parse(item.end!))-Math.max(from,Date.parse(item.start!)))/60000,0);
  return {date,minutes,day:new Date(date+'T12:00:00')};
 });
 const totalHours=week.reduce((sum,day)=>sum+day.minutes,0)/60;
 const hours=new Intl.NumberFormat(intlLocale,{maximumFractionDigits:1});
 return <aside className="workspace-context" aria-label={t("Aperçu de votre organisation")}>
  <section className="workspace-context-card workspace-week-card">
   <header><h2>{t("Cette semaine")}</h2><CalendarDays size={18}/></header>
   <p className="workspace-week-total"><strong key={totalHours} className="motion-stat">{hours.format(totalHours)}<span> h</span></strong><span>{t("au calendrier")}</span></p>
   <div className="workspace-week-chart" aria-label={t("Temps planifié par jour")}>{week.map(day=><button type="button" key={day.date}
    data-today={day.date===today||undefined}
    aria-label={day.day.toLocaleDateString(intlLocale,{weekday:'long',day:'numeric',month:'long'})+', '+hours.format(day.minutes/60)+(locale==="en"&&day.minutes===60?" scheduled hour":t(" heures planifiées"))}
    onClick={()=>onChoose(day.day)}>
    <span className="workspace-week-bar"><span style={{transform:'scaleY('+Math.max(day.minutes ? .08 : .03,Math.min(1,day.minutes/480))+')'}}/></span>
    <span>{day.day.toLocaleDateString(intlLocale,{weekday:'short'}).slice(0,1).toUpperCase()}</span>
   </button>)}</div>
  </section>
  <section className="workspace-context-card">
   <header><h2>{t("À venir")}</h2><Clock3 size={18}/></header>
   {next.length?<div className="workspace-upcoming">{next.map(item=>{
    const date=zonedInput(item.start!,timezone).slice(0,10);
    const category=state.settings.categories.find(entry=>entry.id===item.category);
    const calendar=state.calendars.find(entry=>entry.id===item.calendarId);
    return <button type="button" key={item.id+(item.occurrence||item.start)}
     onClick={event=>onEdit(item,event.currentTarget)} style={{'--upcoming-color':category?.color||'var(--primary)'} as React.CSSProperties}>
     <span className="workspace-upcoming-date">{date===today?t("Aujourd’hui"):new Date(date+'T12:00').toLocaleDateString(intlLocale,{weekday:'short',day:'numeric',month:'short'})}</span>
     <strong>{item.title}</strong>
     <span>{new Date(item.start!).toLocaleTimeString(intlLocale,{timeZone:timezone,hour:'2-digit',minute:'2-digit'})} · {calendar&&calendarLabel(calendar,t)}</span>
    </button>;
   })}</div>:<p className="workspace-context-empty">{t("Aucun rendez-vous à venir dans les calendriers affichés.")}</p>}
  </section>
  {state.access?.tasks&&<section className="workspace-context-card">
   <header><h2>{t("Vos priorités")}</h2><CheckCheck size={18}/></header>
   {tasks.length?<div className="workspace-focus-tasks">{tasks.slice(0,3).map(task=><button type="button" key={task.id} onClick={event=>onEdit(task,event.currentTarget)}>
    <span className="workspace-task-ring" aria-hidden="true"/><span><strong>{task.title}</strong><small>{task.priority==='high'?t("Prioritaire"):task.due?t("Pour le ")+new Date(task.due+'T12:00').toLocaleDateString(intlLocale,{day:'numeric',month:'short'}):t("À planifier")}</small></span>
   </button>)}</div>:<p className="workspace-context-empty">{t("Vos tâches sont à jour. Gardez une place pour vos prochaines idées.")}</p>}
   <button className="workspace-context-link" type="button" onClick={onTasks}>{t("Voir mes tâches")}{tasks.length>0&&<span>{tasks.length}</span>}</button>
  </section>}
 </aside>;
}
