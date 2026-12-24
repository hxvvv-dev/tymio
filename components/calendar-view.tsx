"use client";
import {useI18n} from '@/components/language-provider';

import {CalendarBoard} from './calendar-motion';
import {useMotionTrack} from '@/hooks/use-motion-track';
import {useLayoutEffect,useEffect,useRef,useState,type CSSProperties} from 'react';
import {Plus,ChevronLeft,ChevronRight} from 'lucide-react';
import {CalendarDays} from '@/components/animated-icons';
import {Tabs,TabsContent,TabsList,TabsTrigger} from '@/components/ui/tabs';
import {type Item,type AppState,localDate,zonedInput,occurrences,zonedISO} from '@/lib/tempo-types';
import './calendar-premium.css';

const views=[['day','Jour'],['three-day','3 jours'],['week','Semaine'],['month','Mois']] as const;

// Radix can mount a panel after the parent's effects have run. Position the
// grid at mount, before paint, and never reset a user's scroll on a data refresh.
function initializeHours(node:HTMLDivElement|null){
 if(node)node.scrollTop=7.5*54;
}

export function CalendarView({state,items,anchor,setAnchor,view,setView,onEdit,onCreate}:{state:AppState;items:Item[];anchor:Date;setAnchor:(d:Date)=>void;view:string;setView:(v:string)=>void;onEdit:(i:Item)=>void;onCreate?:(day?:string,hour?:number)=>void}) {
 const {t,intlLocale,locale}=useI18n();
 const period=useRef<HTMLDivElement>(null);
 const tabs=useRef<HTMLDivElement>(null);
 const track=useMotionTrack(view,'[role=tab][aria-selected=true]','under');
 const previous=useRef<{date:string;view:string}|null>(null);
 const date=localDate(anchor);
 useLayoutEffect(()=>{
  const last=previous.current;
  const rank=(value:string)=>views.findIndex(([id])=>id===value);
  const direction=!last?0:last.view!==view?Math.sign(rank(view)-rank(last.view)):Math.sign(date.localeCompare(last.date));
  tabs.current?.style.setProperty('--period-direction',String(direction));
  previous.current={date,view};
 },[date,view]);
 const [now,setNow]=useState(()=>new Date());

 useEffect(()=>{
  const timer=window.setInterval(()=>setNow(new Date()),60_000);
  return ()=>window.clearInterval(timer);
 },[]);


 const start=new Date(anchor);
 if(view==='month') {
  start.setDate(1);
  start.setDate(start.getDate()-(start.getDay()+6)%7);
 } else if(view==='week') start.setDate(start.getDate()-(start.getDay()+6)%7);
 const n=view==='month'?42:view==='day'?1:view==='three-day'?3:7;
 const days=Array.from({length:n},(_,i)=>{const d=new Date(start);d.setDate(start.getDate()+i);return d;});
 const end=new Date(days[n-1]);
 end.setDate(end.getDate()+1);
 const rangeItems=occurrences(items,new Date(zonedISO(localDate(start)+'T00:00',state.settings.timezone)),new Date(zonedISO(localDate(end)+'T00:00',state.settings.timezone)));
 const currentTime=zonedInput(now.toISOString(),state.settings.timezone);
 const today=currentTime.slice(0,10);
 const currentMinutes=Number(currentTime.slice(11,13))*60+Number(currentTime.slice(14,16));
 const showsToday=view!=='month'&&days.some(d=>localDate(d)===today);
 const nowTop=currentMinutes*.9;
 const periodLabel=view==='month'?'':new Intl.DateTimeFormat(intlLocale,{day:'numeric',month:'short'}).formatRange(days[0],days[n-1]);
 // Convert each interval once, rather than twice per item for every month cell.
 const intervals=rangeItems.map(item=>({
  item,from:zonedInput(item.start!,state.settings.timezone).slice(0,10),
  through:zonedInput(item.end!,state.settings.timezone).slice(0,10)
 }));
 const onDay=(d:Date)=>{
  const day=localDate(d);
  return intervals.filter(({from,through})=>from<=day&&through>=day).map(({item})=>item);
 };
 const revision=rangeItems.map(i=>[i.id,i.version,i.start,i.end,i.status,i.category].join(':')).join('|');

 function move(sign:number) {
  const d=new Date(anchor);
  if(view==='month') {d.setDate(1);d.setMonth(d.getMonth()+sign);}
  else d.setDate(d.getDate()+sign*(view==='day'?1:view==='three-day'?3:7));
  setAnchor(d);
 }


 return <Tabs ref={tabs} value={view} onValueChange={setView} className="calendar-view calendar-premium gap-0">
  <div className="calendar-toolbar calendar-motion-toolbar">
   <div className="calendar-period" ref={period} tabIndex={-1} aria-live="polite" aria-atomic="true">
    <h2 key={view+date}>{anchor.toLocaleDateString(intlLocale,{month:'long',year:'numeric'})}</h2>
    {periodLabel&&<span key={view+date+'range'}>{periodLabel}</span>}
   </div>
   <div className="calendar-controls">
    <button className="btn calendar-today-button" onClick={()=>{setAnchor(new Date(today+'T12:00'));}}>{t("Aujourd’hui")}</button>
    <span className="calendar-period-arrows">
     <button className="icon-btn" aria-label={t("Période précédente")} onClick={()=>move(-1)}><ChevronLeft size={18}/></button>
     <button className="icon-btn" aria-label={t("Période suivante")} onClick={()=>move(1)}><ChevronRight size={18}/></button>
    </span>
   </div>
   <TabsList ref={track} aria-label={t("Affichage du calendrier")}>
    {views.map(([value,label])=><TabsTrigger key={value} value={value}>{t(label)}</TabsTrigger>)}
   </TabsList>
  </div>

  {!rangeItems.length&&<div className="calendar-empty-inline" role="status">
   <CalendarDays size={18} aria-hidden="true"/>
   <span>{t("Aucun événement sur cette période.")}</span>
   {onCreate&&<button className="calendar-empty-action" onClick={()=>onCreate()}><Plus size={16}/>{t("Ajouter un rendez-vous")}</button>}
  </div>}

  {views.map(([value])=><TabsContent key={value} value={value} tabIndex={-1}>
   {view===value&&<CalendarBoard key={view+localDate(start)} view={view} revision={revision}>
    {view==='month'?<div className="calendar-month-layout" tabIndex={0} role="region" aria-label={t("Calendrier du mois, défilement horizontal possible")}>
     <div className="month-labels">{[t("Lun"),t("Mar"),t("Mer"),t("Jeu"),t("Ven"),t("Sam"),t("Dim")].map(d=><span key={d}>{d}</span>)}</div>
     <div className="month-grid">{days.map(d=><div key={localDate(d)} className={'month-cell '+(d.getMonth()!==anchor.getMonth()?'outside':'')} data-calendar-today={localDate(d)===today||undefined} data-weekend={d.getDay()===0||d.getDay()===6||undefined}>
      {onCreate?<button className={localDate(d)===today?'day-number today':'day-number'} aria-current={localDate(d)===today?'date':undefined} onClick={()=>onCreate(localDate(d),9)} aria-label={t("Ajouter le ")+d.toLocaleDateString(intlLocale)}>{d.getDate()}</button>:<span className={localDate(d)===today?'day-number today':'day-number'} aria-current={localDate(d)===today?'date':undefined}>{d.getDate()}</span>}
      {onDay(d).slice(0,3).map(i=>{
       const category=state.settings.categories.find(c=>c.id===i.category);
       const time=new Date(i.start!).toLocaleTimeString(intlLocale,{timeZone:state.settings.timezone,hour:'2-digit',minute:'2-digit'});
       return <button className="month-event" key={i.id+i.start} data-motion-item={i.id+':'+(i.occurrence??'')} data-motion-version={i.version+':'+i.status} style={{'--event-color':category?.color||'#5273d8','--event-bg':category?.bg||'#edf2ff'} as CSSProperties} onClick={e=>{e.currentTarget.focus({preventScroll:true});onEdit(i);}} aria-label={`${i.title}, ${time}`} title={`${i.title} · ${time}`}>
        <span className="month-event-time">{time}</span><span className="month-event-title">{i.title}</span>
       </button>;
      })}
      {onDay(d).length>3&&<button className="text-btn calendar-more-events" onClick={()=>{setAnchor(d);setView('day');period.current?.focus();}}>+{onDay(d).length-3} {t("autres")}</button>}
     </div>)}</div>
    </div>:<div className="calendar-week-layout" tabIndex={view==='week'?0:undefined} role={view==='week'?'region':undefined} aria-label={view==='week'?t("Calendrier de la semaine, défilement horizontal possible"):undefined}>
     <div className="calendar-week-content">
      <div className="week-head" style={{gridTemplateColumns:`48px repeat(${n},minmax(0,1fr))`}}>
       <span aria-hidden="true">{t("Heure")}</span>
       {days.map(d=><div key={localDate(d)} className={localDate(d)===today?'is-today':''} data-weekend={d.getDay()===0||d.getDay()===6||undefined}>
        <small>{d.toLocaleDateString(intlLocale,{weekday:'short'})}</small><b aria-current={localDate(d)===today?'date':undefined}>{d.getDate()}</b>
       </div>)}
      </div>
      <div className="week-scroll" ref={initializeHours} tabIndex={0} role="region" aria-label={t("Horaires et événements")}>
       <div className="week-body" style={{gridTemplateColumns:`48px repeat(${n},minmax(0,1fr))`,height:1296}}>
        <div className="hours">
         {Array.from({length:24},(_,i)=>{
          // The midnight label sits inside the grid. Other labels straddle each hour line.
          const labelCenter=i===0?8:i*54;
          const nearNow=showsToday&&Math.abs(labelCenter-nowTop)<19;
          return <span key={i} data-near-now={nearNow||undefined}>{String(i).padStart(2,'0')}:00</span>;
         })}
         {showsToday&&<time className="calendar-now-time" style={{top:`clamp(10px, ${nowTop}px, 100% - 10px)`}} aria-hidden="true">{currentTime.slice(11,16)}</time>}
        </div>
        {days.map(d=><div className="day-column" key={localDate(d)} data-calendar-today={localDate(d)===today||undefined} data-weekend={d.getDay()===0||d.getDay()===6||undefined}>
         {onCreate&&Array.from({length:24},(_,h)=><button className="hour-slot" key={h} style={{top:h*54}} tabIndex={-1} aria-label={locale==='en'?`Create an event on ${d.toLocaleDateString(intlLocale)} at ${String(h).padStart(2,'0')}:00`:`Créer le ${d.toLocaleDateString(intlLocale)} à ${h} heures`} onClick={()=>onCreate(localDate(d),h)}/>)}
         {onDay(d).map((i,_index,all)=>{
          const category=state.settings.categories.find(c=>c.id===i.category);
          const s=zonedInput(i.start!,state.settings.timezone),e=zonedInput(i.end!,state.settings.timezone);
          const a=s.slice(0,10)<localDate(d)?0:Number(s.slice(11,13))*60+Number(s.slice(14,16));
          const b=e.slice(0,10)>localDate(d)?1440:Number(e.slice(11,13))*60+Number(e.slice(14,16));
          if(b<=a)return null;
          const overlaps=all.filter(x=>new Date(x.start!)<new Date(i.end!)&&new Date(x.end!)>new Date(i.start!));
          const lane=overlaps.findIndex(x=>x.id===i.id&&x.start===i.start);
          const timeLabel=`${s.slice(11)} – ${e.slice(11)}`;
          return <button key={i.id+i.start} data-motion-item={i.id+':'+(i.occurrence??'')} data-motion-version={i.version+':'+i.status} className={'event-block '+(i.status==='done'?'complete':'')} data-short={b-a<60||undefined} data-narrow={overlaps.length>2||undefined} style={{top:a*.9+2,height:Math.max((b-a)*.9-4,24),left:`calc(${lane*100/overlaps.length}% + 3px)`,width:`calc(${100/overlaps.length}% - 6px)`,'--event-color':category?.color||'#5273d8','--event-bg':category?.bg||'#edf2ff'} as CSSProperties} onClick={e=>{e.currentTarget.focus({preventScroll:true});onEdit(i);}} aria-label={`${i.title}, ${timeLabel}${i.location?', '+i.location:''}`} title={`${i.title} · ${timeLabel}`}>
           <strong>{i.title}</strong>
           <small className="event-time">{s.slice(11)}<span className="event-end-time"> – {e.slice(11)}</span></small>
           {i.location&&b-a>75&&<small className="event-location">{i.location}</small>}
          </button>;
         })}
         {localDate(d)===today&&<div className="calendar-now-line" style={{top:nowTop}} aria-hidden="true"><span>{currentTime.slice(11,16)}</span></div>}
        </div>)}
       </div>
      </div>
     </div>
    </div>}
   </CalendarBoard>}
  </TabsContent>)}
 </Tabs>;
}
