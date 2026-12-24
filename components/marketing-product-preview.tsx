'use client';
import {MotionNumber} from './ui-transitions';
import Link from 'next/link';
import {useI18n} from '@/components/language-provider';
import {useEffect,useRef,useState} from 'react';
import {ArrowUpRight,ShieldCheck} from 'lucide-react';
import {CalendarDays,CheckCheck,Users,Sparkles} from './animated-icons';
import {CalendarView} from './calendar-view';
import {ItemList} from './tempo-views';
import {WorkspaceMio} from './workspace-mio';
import {useIsMobile} from '@/hooks/use-mobile';
import {defaultSettings,zonedISO,type AppState,type Item} from '@/lib/tempo-types';

const day='2026-10-14';
function example(id:string,title:string,category:string,hour:string|null,kind:Item['kind']='event',calendarId='personal'):Item{
 const start=hour?zonedISO(`${day}T${hour}`,'Europe/Paris'):null;
 return {id,title,category,calendarId,version:1,kind,start,end:start?new Date(new Date(start).getTime()+3600000).toISOString():null,due:day,duration:60,priority:id==='task-2'?'high':'normal',status:'todo',location:'',notes:'',reminder:15,repeat:'none',repeatUntil:null,timezone:'Europe/Paris',flexible:kind==='task',participants:[]};
}
const initial:Item[]=[example('event-1','Point équipe','travail','09:00'),example('event-2','Déjeuner en famille','famille','12:30','event','family'),example('task-1','Envoyer le dossier','travail',null,'task'),example('task-2','Préparer la présentation','travail',null,'task'),example('task-3','Passer à la boulangerie','personnel',null,'task')];
export type MarketingPreviewView='calendar'|'tasks'|'groups';
const pages=[{id:'calendar',label:'Calendrier',icon:CalendarDays},{id:'tasks',label:'Tâches',icon:CheckCheck},{id:'groups',label:'Groupes',icon:Users}] as const;
export function MarketingProductPreview({activeView,onViewChange}:{activeView?:MarketingPreviewView;onViewChange?:(view:MarketingPreviewView)=>void}={}){
  const {t, locale} = useI18n();
 const [localPage,setLocalPage]=useState<MarketingPreviewView>('calendar'),[sampleItems,setItems]=useState(initial),[anchor,setAnchor]=useState(new Date(day+'T12:00:00')),[chosenView,setView]=useState<string|null>(null),[message,setMessage]=useState<string | {kind:'task'|'event'|'plan';id:string}>('Cliquez sur les onglets et explorez les vues.');
 const mobile=useIsMobile();
 const view=chosenView??(mobile?'day':'three-day');
 const items=sampleItems.map(item=>({...item,title:t(item.title)}));
 const feedback=()=>{
  if(typeof message==='string')return t(message);
  const title=items.find(item=>item.id===message.id)?.title;
  if(message.kind==='task')return locale==='en'
   ? `Example “${title}”. Open the app to edit your own tasks.`
   : `Exemple : « ${title} ». L’édition complète est disponible dans l’application.`;
  if(message.kind==='plan')return locale==='en'
   ? `Mio can suggest a time for “${title}” in the app.`
   : `« ${title} » : Mio peut vous proposer un créneau dans l’application.`;
  return locale==='en'
   ? `Example “${title}”. Select “Open the app” to manage your own events.`
   : `Exemple : « ${title} ». Cliquez sur « Ouvrir l’application » pour gérer vos propres événements.`;
 };
 const page=activeView??localPage;
 const preview=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  // Wait for the selected tab to mount, especially when mobile switches to Day.
  if(page==='tasks'||view==='month')return;
  const frame=requestAnimationFrame(()=>{
    const schedule=preview.current?.querySelector<HTMLElement>('.week-scroll');
    if(schedule)schedule.scrollTop=(page==='groups'?11:8)*54;
  });
  return ()=>cancelAnimationFrame(frame);
 },[page,view,anchor]);
 const state:AppState={user:{id:'demo',name:t('Mon espace')},settings:defaultSettings,calendars:[{id:'personal',name:t('Personnel'),color:'#5273d8',shared:0,role:'owner',members:[]},{id:'family',name:t('Famille'),color:'#dc9550',shared:1,role:'owner',members:[{user_id:'demo',name:t('Vous'),role:'owner'},{user_id:'sample',name:'Camille',role:'editor'}]}],items,history:[],ai:false,local:true};
 const tasks=items.filter(i=>i.kind==='task');
 const notice=()=>setMessage('Dans l’application, Mio s’ouvre ici. Cet aperçu ne demande aucun accès au microphone.');
 const select=(id:MarketingPreviewView)=>{setLocalPage(id);onViewChange?.(id);setMessage('Données d’exemple : aucune modification de votre espace personnel.');};
 return <div ref={preview} className="mk-app-preview" data-motion="off" aria-label={t("Aperçu interactif des pages Tymio")}>
  <div className="mk-app-framebar"><span><i/><i/><i/></span><span>{t('tymio · votre espace')}</span><Link href="/" prefetch={false}>{t('Ouvrir l’application')} <ArrowUpRight size={14}/></Link></div>
  <div className="mk-app-layout"><aside className="mk-app-nav"><div className="brand"><img src="/tymio-logo.png" alt="" width={35} height={42}/>tymio.</div><p>{t('VOTRE QUOTIDIEN')}</p><nav aria-label={t("Pages de l’aperçu")}>{pages.map(({id,label,icon:Icon})=><button key={id} className="nav-item" aria-pressed={page===id} onClick={()=>select(id)}><Icon size={18}/>{t(label)}</button>)}</nav><div className="mk-app-side-note"><img src="/tymio-logo.png" width={40} height={48} alt=""/><strong>{t('Votre espace,')}<br/>{t('à votre rythme.')}</strong><span>{t('Données d’exemple')}</span></div></aside>
  <div className="mk-app-main"><div className="mk-app-breadcrumb">{t('Mon espace')} <span>/</span> {t(pages.find(p=>p.id===page)?.label??'')}<span className="mk-app-sample">{t('APERÇU INTERACTIF')}</span></div><div className="workspace-body mk-app-content" key={page}>
   {page==='groups'?<header className="group-hub-header"><div className="group-identity"><span className="team-symbol"><Users size={24}/></span><div><span className="groups-kicker">{t('ESPACE PARTAGÉ')}</span><h3>{t('Famille')}</h3><p>{t('2 membres · Vous gérez ce groupe')}</p></div></div><span className="team-role"><ShieldCheck size={14}/>{t('Leader du groupe')}</span></header>:<div className="title-row"><div><h3>{page==='calendar'?t('Votre calendrier'):t('Vos tâches')}</h3></div></div>}
   {page==='calendar'&&<WorkspaceMio onVoice={notice} onWrite={notice} preview/>}
   {page==='tasks'?<><div className="task-overview"><div><CheckCheck size={21}/><span><MotionNumber value={tasks.filter(i=>i.status!=='done').length}/><small>{t('À avancer')}</small></span></div><div><Sparkles size={21}/><span><MotionNumber value={tasks.filter(i=>i.priority==='high'&&i.status!=='done').length}/><small>{t('Prioritaires')}</small></span></div><div><CheckCheck size={21}/><span><MotionNumber value={tasks.filter(i=>i.status==='done').length}/><small>{t('Terminées')}</small></span></div></div><ItemList items={tasks} state={state} onEdit={i=>setMessage({kind:'task',id:i.id})} onComplete={i=>setItems(all=>all.map(item=>item.id===i.id?{...item,status:item.status==='done'?'todo':'done'}:item))} onPlan={i=>setMessage({kind:'plan',id:i.id})}/></>:<CalendarView state={state} items={items.filter(i=>i.kind==='event'&&(page!=='groups'||i.calendarId==='family'))} anchor={anchor} setAnchor={setAnchor} view={view} setView={setView} onEdit={i=>setMessage({kind:'event',id:i.id})} onCreate={()=>setMessage('L’ajout d’un événement se fait dans votre espace. Cet aperçu est sans enregistrement.')}/>}
  </div><p className="mk-app-feedback" role="status">{feedback()}</p></div></div><p className="mk-app-caption">{t('Explorez Tymio avec des données d’exemple. Rien n’est enregistré dans votre espace.')}</p>
 </div>;
}
