'use client';
import {useEffect,useMemo,useState} from 'react';
import {ArrowUpRight,CalendarDays,Clock3,ListChecks,Plus} from 'lucide-react';
import {useI18n} from './language-provider';
import {DailyAgenda} from './daily-agenda';
import {MoreArrow} from './ui-transitions';
import {DayHorizon} from './day-horizon';
import {ItemList,type ItemListEmptyState} from './tempo-views';
import {occurrences,zonedInput,zonedISO,type AppState,type Item} from '@/lib/tempo-types';
import {nextDay} from '@/lib/daily-domain';

type Props={
  state:AppState; items:Item[]; tasks:Item[]; taskEmpty:ItemListEmptyState;
  filteredEmpty?:Omit<ItemListEmptyState,'title'>;
  onChanged:()=>Promise<void>; onDocument:(id:string)=>void;
  onEdit:(item:Item)=>void; onComplete:(item:Item)=>void; onPlan:(item:Item)=>void;
  onEvent:()=>void; onTask:()=>void; onCalendar:()=>void; onTasks:()=>void;
};

function DayPanel({title,action,open,children,kind}:{
  title:string; action:string; open:()=>void; children:React.ReactNode; kind:'schedule'|'tasks';
}){
  const Icon=kind==='schedule'?CalendarDays:ListChecks;
  return <section className={'day-panel day-'+kind}>
    <h2><button onClick={open} aria-label={title+' · '+action} title={action}>
      <Icon aria-hidden size={19}/>{title}<MoreArrow size={17}/>
    </button></h2>
    {children}
  </section>;
}

export function TodayDashboard({state,items,tasks,taskEmpty,filteredEmpty,onChanged,onDocument,
  onEdit,onComplete,onPlan,onCalendar,onTasks,onTask,onEvent}:Props){
  const {t,intlLocale}=useI18n();
  const [now,setNow]=useState(()=>new Date());
  useEffect(()=>{
    const tick=()=>setNow(new Date());
    const timer=setInterval(tick,60000);
    window.addEventListener('focus',tick);
    return ()=>{clearInterval(timer);window.removeEventListener('focus',tick);};
  },[]);
  const timeZone=state.settings.timezone;
  const day=zonedInput(now.toISOString(),timeZone).slice(0,10);
  const {schedule,upcoming,hours}=useMemo(()=>{
    const from=new Date(zonedISO(day+'T00:00',timeZone));
    const until=new Date(zonedISO(nextDay(day)+'T00:00',timeZone));
    const schedule=occurrences(items,from,until).sort((a,b)=>Date.parse(a.start!)-Date.parse(b.start!));
    const endDay=new Date(day+'T12:00:00Z');
    endDay.setUTCDate(endDay.getUTCDate()+14);
    const horizon=new Date(zonedISO(endDay.toISOString().slice(0,10)+'T00:00',timeZone));
    const upcoming=occurrences(items.filter(i=>i.kind==='event'&&i.status!=='done'),from,horizon)
      .sort((a,b)=>Date.parse(a.start!)-Date.parse(b.start!));
    const hours=schedule.reduce((sum,i)=>sum+Math.min(+until,Date.parse(i.end!))-Math.max(+from,Date.parse(i.start!)),0)/3600000;
    return {schedule,upcoming,hours};
  },[items,day,timeZone]);
  const next=upcoming.find(i=>Date.parse(i.end!)>+now);
  const underway=next&&Date.parse(next.start!)<=+now;
  const time=new Intl.DateTimeFormat(intlLocale,{timeZone,hour:'2-digit',minute:'2-digit'});
  const interval=next&&time.formatRange(new Date(next.start!),new Date(next.end!));
  const listProps={state,onEdit,onComplete,onPlan};
  const emptySchedule=filteredEmpty?{title:t("Aucun élément avec ces filtres."),...filteredEmpty}
    :{title:t("Rien au calendrier aujourd’hui."),actionLabel:t("Nouvel événement"),onAction:onEvent};
  const urgent=tasks.filter(i=>i.priority==='high').length;
  const late=tasks.filter(i=>i.due&&i.due<day).length;
  return <div className="day-home">
    <section className="day-feature">
      <DayHorizon/>
      <div className="day-feature-copy">
        <span><CalendarDays size={16} aria-hidden/>{!next?t("Les 14 prochains jours","Next 14 days"):underway?t("En cours","In progress"):t("Prochain rendez-vous","Next event")}</span>
        {next?<><h2><button onClick={()=>onEdit(next)} title={next.title}><span>{next.title}</span><ArrowUpRight size={20} aria-hidden/></button></h2>
          <p><Clock3 size={16} aria-hidden/>{zonedInput(next.start!,timeZone).slice(0,10)===zonedInput(next.end!,timeZone).slice(0,10)&&
              (zonedInput(next.start!,timeZone).slice(0,10)===day?t("Aujourd’hui"):
              new Date(next.start!).toLocaleDateString(intlLocale,{timeZone,weekday:'short',day:'numeric',month:'short'}))+' · '}
            {interval}</p></>:
          <><h2>{filteredEmpty?t("Aucun rendez-vous avec ces filtres","No matching events"):t("Aucun rendez-vous prévu","No events scheduled")}</h2>
            <button className="day-banner-link" onClick={filteredEmpty?.onAction??onCalendar}>
              {filteredEmpty?.actionLabel??t("Ouvrir le calendrier","Open calendar")}<ArrowUpRight size={16} aria-hidden/>
            </button></>}
      </div>
    </section>
    {(late>0||urgent>0)&&<button className="day-attention" onClick={onTasks}>
      <ListChecks size={17} aria-hidden/>
      {urgent>0&&<span>{urgent} {urgent===1?t("tâche prioritaire","high priority task"):t("tâches prioritaires","high priority tasks")}</span>}
      {late>0&&<strong>{late} {late===1?t("tâche en retard","overdue task"):t("tâches en retard","overdue tasks")}</strong>}
      <MoreArrow size={16}/>
    </button>}
    <div className="day-columns">
      <DailyAgenda revision={day+timeZone+JSON.stringify(state.items)} onChanged={onChanged} onDocument={onDocument}/>
      <div className="day-aside">
        <DayPanel kind="tasks" title={t("Mes tâches","My tasks")} open={onTasks} action={t("Voir mes tâches")}>
          {tasks.length>0?<><div className="day-meta">
            <span>{tasks.length} {t("à faire","to do")}</span>
            {late>0?<strong className="day-late">{late} {t("en retard","overdue")}</strong>:urgent>0&&<strong>{urgent} {urgent===1?t("prioritaire","high priority"):t("prioritaires","high priority")}</strong>}
            <button onClick={onTask}><Plus size={16} aria-hidden/>{t("Tâche")}</button>
          </div><ItemList items={tasks.slice(0,5)} {...listProps}/></>:<DayEmpty {...taskEmpty}/>}
        </DayPanel>
        <DayPanel kind="schedule" title={t("Planning du jour","Today's schedule")} open={onCalendar} action={t("Ouvrir le calendrier","Open calendar")}>
          {schedule.length>0?<><div className="day-meta">
            <span>{schedule.length} {schedule.length===1?t("élément","item"):t("éléments","items")}</span>
            <span>{hours.toLocaleString(intlLocale,{maximumFractionDigits:1})} h {t("planifiées","scheduled")}</span>
            <button onClick={onEvent}><Plus size={16} aria-hidden/>{t("Événement")}</button>
          </div><ItemList items={schedule} {...listProps} timeline/></>:<DayEmpty {...emptySchedule}/>}
        </DayPanel>
      </div>
    </div>
  </div>;
}

function DayEmpty({title,actionLabel,onAction}:Pick<ItemListEmptyState,'title'|'actionLabel'|'onAction'>){
  return <div className="day-empty"><p>{title}</p>{onAction&&<button onClick={onAction}>{actionLabel}<ArrowUpRight size={16} aria-hidden/></button>}</div>;
}
