"use client";
import {MotionNumber} from './ui-transitions';
import {useMotionTrack} from '@/hooks/use-motion-track';
import {useI18n,LanguageSwitch} from '@/components/language-provider';
import {categoryLabel} from '@/lib/i18n/workspace';
import {useState,useEffect,useCallback,useRef} from 'react';
import {Plus,AudioLines,RefreshCw,WifiOff,MessageSquare,HelpCircle,Building2,Flag,ListTodo,CircleCheck,ChevronRight} from 'lucide-react';
import {CalendarDays,CheckCheck,Users,Sun,Bell,Mic,FileText} from '@/components/animated-icons';
import {SidebarProvider,SidebarTrigger} from '@/components/ui/sidebar';
import {MioCompanion} from './mio-companion';
import {WorkspaceSearch} from './workspace-search';
import {WorkspaceSidebar} from './workspace-sidebar';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {toast} from 'sonner';
import {Toaster} from './ui/sonner';
import {ThemeToggle} from './appearance';
import {BillingSettings} from './billing-settings';
import {EventNotes} from './event-notes';
import {GettingStarted} from './getting-started';
import {WorkspaceLoading} from './workspace-loading';
import {EventEditor} from './event-editor';
import {AssistantPanel,type AssistantHandle} from './assistant-panel';
import {ProfessionalCalendar} from './professional-calendar';
import {Inbox} from './inbox';
import {WorkspaceMio} from './workspace-mio';
import {WorkspaceContext} from './workspace-context';
import {useWorkspaceNavigation,useCalendarViewPreference} from '@/hooks/use-workspace-navigation';
import {DropdownMenu,DropdownMenuTrigger,DropdownMenuContent,DropdownMenuItem,DropdownMenuSeparator,DropdownMenuLabel} from './ui/dropdown-menu';
import {GroupWorkspace} from './group-workspace';
import {TodayDashboard} from './today-dashboard';
import {MailDocuments} from './mail-documents';
import {CalendarView} from './calendar-view';
import {ItemList,Groups,SettingsView,HistoryView} from './tempo-views';
import {Pick,api} from './tempo-controls';
import {type AppState,type Item,localDate,zonedISO,zonedInput,occurrences,findSlots} from '@/lib/tempo-types';
import {type Proposal} from '@/lib/assistant';
import {applyMioProposal,MioActionError,verifyMioProposal} from '@/lib/mio-action-client';
const navigation=[
 {id:'today',name:'Aujourd’hui',icon:Sun,feature:'tasks'},
 {id:'calendar',name:'Calendrier',icon:CalendarDays,feature:null},
 {id:'tasks',name:'Tâches',icon:CheckCheck,feature:'tasks'},
 {id:'professional',name:'Professionnel',icon:CalendarDays,feature:'professional'},
 {id:'groups',name:'Groupes',icon:Users,feature:null},
 {id:'documents',name:'Documents',icon:FileText,feature:null},
] as const;
export default function Tymio(){
 const {t,intlLocale}=useI18n();
 const [helpRequest,setHelpRequest]=useState(0),[onboardingActive,setOnboardingActive]=useState(false);const {page:requestedPage,setPage,direction}=useWorkspaceNavigation();const {view,setView}=useCalendarViewPreference();const [state,setState]=useState<AppState|null>(null),[subscriptionRequired,setSubscriptionRequired]=useState(false),[error,setError]=useState(''),[anchor,setAnchor]=useState(new Date()),[editor,setEditor]=useState<Item|null>(null),[assistant,setAssistant]=useState(false),[activeCalendar,setActiveCalendar]=useState<string>(),[documentId,setDocumentId]=useState<string>(),[search,setSearch]=useState(false),[hidden,setHidden]=useState<string[]>([]),[category,setCategory]=useState('all'),[taskStatus,setTaskStatus]=useState('active'),[lastId,setLastId]=useState<string>(),[invite,setInvite]=useState(''),[joining,setJoining]=useState(false),[online,setOnline]=useState(true);const [proposalEdit,setProposalEdit]=useState<{update:(item:Item)=>void}|null>(null);
const [signInRequired,setSignInRequired]=useState(false);
const editorOrigin=useRef<HTMLElement|null>(null);
const requestedFeature=navigation.find(entry=>entry.id===requestedPage)?.feature;
const page=state&&requestedFeature&&!state.access?.[requestedFeature]?'calendar':requestedPage;
const mobileTrack=useMotionTrack(page,'[aria-current=page]','under');
const assistantRef=useRef<AssistantHandle>(null);const stateRef=useRef(state);stateRef.current=state;const reminded=useRef(new Set<string>());const offeredReminderSetup=useRef(false);const loadGeneration=useRef(0);
const load=useCallback(async()=>{
 const generation=++loadGeneration.current;
 try{
  const data=await api('state');
  if(generation!==loadGeneration.current)return;
  setState(data);
  setSubscriptionRequired(false);
  setSignInRequired(false);
  setError('');
 }catch(e){
  if(generation!==loadGeneration.current)return;
  const status=(e as {status?:number}).status;
  setSignInRequired(status===401);
  if(status===402){setState(null);setSubscriptionRequired(true);}
  setError((e as Error).message);
 }
},[]);
const showProNotice=useCallback((message:string)=>{
 toast(message,{id:'tymio-pro-required',action:{label:t("Voir Tymio Pro"),onClick:()=>location.assign('/abonnement')}});
},[t]);
useEffect(()=>{
 const blocked=()=>{
  showProNotice(t("Cette fonctionnalité est incluse dans Tymio Pro."));
  setAssistant(false);
 };
 window.addEventListener('tymio:subscription-required',blocked);
 return()=>window.removeEventListener('tymio:subscription-required',blocked);
},[showProNotice,t]);
useEffect(()=>{if(page!==requestedPage)setPage(page);},[page,requestedPage,setPage]);
useEffect(()=>{void load();const timer=setInterval(()=>void load(),20000);const on=()=>{setOnline(true);void load();},off=()=>setOnline(false);window.addEventListener('online',on);window.addEventListener('offline',off);setInvite(new URLSearchParams(location.search).get('invite')||'');if('serviceWorker'in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});return()=>{clearInterval(timer);window.removeEventListener('online',on);window.removeEventListener('offline',off);};},[load]);
useEffect(()=>{if(!state)return;function tick(){const now=Date.now();const list=occurrences(state!.items.filter(i=>i.reminder>=0&&i.status!=='done'),new Date(now-60000),new Date(now+8*86400000));for(const i of list){const time=new Date(i.start!).getTime()-i.reminder*60000;const key=i.id+i.start+i.reminder;if(now>=time&&now<time+60000&&!reminded.current.has(key)){reminded.current.add(key);toast(t("Bientôt : ")+i.title,{description:new Date(i.start!).toLocaleTimeString(intlLocale,{timeZone:state!.settings.timezone,hour:'2-digit',minute:'2-digit'}),duration:20000});if('Notification'in window&&Notification.permission==='granted')navigator.serviceWorker?.ready.then(async reg=>{if(!await reg.pushManager?.getSubscription())await reg.showNotification(i.title,{body:t("Votre rendez-vous commence bientôt."),icon:'/tymio-logo.png',tag:key,data:{url:'/?rappel='+encodeURIComponent(i.id)}});}).catch(()=>{});}}}tick();const timer=setInterval(tick,15000);return()=>clearInterval(timer);},[state,t,intlLocale]);
useEffect(()=>{
 if(!state)return;
 const url=new URL(window.location.href);
 const itemId=url.searchParams.get('rappel');
 if(!itemId)return;
 url.searchParams.delete('rappel');
 window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);
 const item=state.items.find(entry=>entry.id===itemId);
 if(!item){
  toast(t("Ce rendez-vous ou cette tâche n’est plus accessible."));
  return;
 }
 setPage(item.kind==='task'?'tasks':'calendar');
 if(item.start)setAnchor(new Date(item.start));
 setLastId(item.id);
 setEditor(item);
},[state,setPage,t]);
useEffect(()=>{const modelContext=(document as any).modelContext;if(!modelContext?.registerTool)return;const lifecycle=new AbortController();Promise.resolve(modelContext.registerTool({name:'start_tempo_event_creation',description:t("Ouvre le formulaire Tymio avec le titre proposé. Ne crée aucun événement."),inputSchema:{type:'object',properties:{title:{type:'string'}},required:['title'],additionalProperties:false},annotations:{readOnlyHint:false},execute:(input:any)=>{if(typeof input?.title!=='string'||!input.title.trim()||input.title.length>180)throw new Error(t("Titre invalide"));if(!stateRef.current)throw new Error(t("Calendrier indisponible"));const i=fresh();i.title=input.title;setEditor(i);return {status:'form_opened',saved:false};}},{signal:lifecycle.signal})).catch(()=>{});return()=>lifecycle.abort();},[t]);
function fresh(kind:'event'|'task'='event',day?:string,hour?:number,calendarId?:string):Item{const state=stateRef.current;const tz=state!.settings.timezone;const now=zonedInput(new Date().toISOString(),tz);const s=kind==='task'?null:zonedISO((day||now.slice(0,10))+`T${String(hour??Math.min(23,Number(now.slice(11,13))+1)).padStart(2,'0')}:00`,tz);return {id:crypto.randomUUID(),calendarId:calendarId||state!.calendars.find(c=>c.role!=='reader')!.id,version:0,kind,title:'',category:'personnel',start:s,end:s?new Date(new Date(s).getTime()+3600000).toISOString():null,due:null,duration:60,priority:'normal',status:'todo',location:'',notes:'',reminder:15,repeat:'none',repeatUntil:null,timezone:tz,flexible:kind==='task',participants:[]};}
function clearInvite(){setInvite('');const url=new URL(window.location.href);url.searchParams.delete('invite');window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);}
function startVoice(){
 if(!stateRef.current?.access?.ai){
  showProNotice(t("Mio vocal est inclus dans Tymio Pro."));
  return;
 }
 setAssistant(true);
 assistantRef.current?.startListening();
}
function edit(i:Item,origin:HTMLElement|null=null){editorOrigin.current=origin;setLastId(i.id);setEditor(i);}
function clearFilters(){setCategory('all');setHidden([]);}
function reminderSetup(item:Item){
 if(offeredReminderSetup.current||item.kind!=='event'||item.reminder<0
   ||stateRef.current?.items.some(entry=>entry.kind==='event'&&entry.reminder>=0))return;
 offeredReminderSetup.current=true;
 return {action:{label:t("Configurer les rappels"),onClick:()=>{setAssistant(false);setPage('settings');}}};
}
async function save(item:Item,allow=false,scope='series'){if(item.occurrence&&scope==='one'){const r=await api('occurrence',{item,allowConflict:allow});setLastId(r.item.id);}else{const payload={...item,participants:item.participants.filter(Boolean)};delete payload.occurrence;const r=await api('items',{item:payload,allowConflict:allow});setLastId(r.item.id);}const setup=reminderSetup(item);await load();toast.success(t("Enregistré dans votre calendrier"),setup);}
async function remove(item:Item,scope='series'){if(item.occurrence&&scope==='one'){const source=state!.items.find(i=>i.id===item.id)!;if(source.version!==item.version)throw new Error(t("Cet élément a changé. Actualisez le calendrier."));await api('items',{item:{...source,exceptions:[...(source.exceptions||[]),item.occurrence]},allowConflict:true});}else await api('items',{id:item.id,version:item.version},'DELETE');await load();toast.success(t("Élément supprimé"),{action:{label:t("Historique"),onClick:()=>setPage('history')}});}
async function apply(p:Proposal){
 const userId=stateRef.current?.user.id;
 if(!userId)throw new MioActionError(t("Votre session doit être vérifiée avant cet enregistrement."),true);
 const receipt=await applyMioProposal(p,undefined,userId);
 if(p.operation==='save'){
  setLastId(receipt.itemId);
  const setup=reminderSetup(receipt.item??p.item);
  if(setup)toast(t("Votre rendez-vous a un rappel."),setup);
 }else setLastId(id=>id===receipt.itemId?undefined:id);
 void load();
}
async function complete(i:Item){try{await save({...i,status:i.status==='done'?'todo':'done'},true,i.occurrence?'one':'series');}catch(e){toast.error(t((e as Error).message));}}
function plan(i:Item){const slots=findSlots(state!.items.filter(x=>x.id!==i.id),i.duration,new Date(),14,state!.settings).filter(s=>!i.due||zonedInput(s,state!.settings.timezone).slice(0,10)<=i.due!);if(!slots.length){toast.error(t("Aucun créneau disponible avant l’échéance."));return;}edit({...i,start:slots[0],end:new Date(new Date(slots[0]).getTime()+i.duration*60000).toISOString()});}
if(subscriptionRequired)return <BillingSettings/>;
if(!state&&!error)return <WorkspaceLoading/>;
if(!state)return <div className="loading-state"><LanguageSwitch/><a className="brand" href="/decouvrir"><img className="tymio-brand-logo" src="/tymio-logo.png" alt="" width={52} height={52}/>tymio.</a>{error?<><h1>{signInRequired?t("Votre temps mérite un peu de calme."):t("Votre calendrier n’est pas disponible.")}</h1><p>{t(error)}</p>{!signInRequired&&<button className="btn primary" onClick={load}>{t("Réessayer")}</button>}<a className="btn" href={'/connexion'+(invite?'?invite='+encodeURIComponent(invite):'')} target="_top">{t("Se connecter")}</a></>:<><RefreshCw className="spin"/><p>{t("Votre espace se prépare…")}</p></>}</div>;
const hasMio=!!state.access?.ai;
const availableNavigation=navigation.filter(({feature})=>!feature||state.access?.[feature]).map(entry=>({...entry,name:t(entry.name)}));
const mobilePages=state.access?.tasks?['today','calendar','tasks']:['calendar','groups'];
const visibleItems=state.items.filter(i=>!hidden.includes(i.calendarId));
const items=visibleItems.filter(i=>category==='all'||i.category===category);
const title=page==='calendar'?t("Votre calendrier"):page==='today'?t("Votre journée"):page==='tasks'?t("Vos tâches"):page==='professional'?t("Votre activité"):page==='groups'?t("Vos groupes"):page==='documents'?t("Vos documents"):page==='settings'?t("Vos préférences"):t("Votre historique");
const now=new Date(),tz=state.settings.timezone;
const firstName=state.settings.name.trim().split(/\s+/)[0];
const greeting=page==='today'&&Number(zonedInput(now.toISOString(),tz).slice(11,13))>=18?t("Bonsoir","Good evening"):t("Bonjour","Hello");
const priorityOrder={high:0,normal:1,low:2};
const allTasks=items.filter(i=>i.kind==='task').sort((a,b)=>priorityOrder[a.priority]-priorityOrder[b.priority]||(a.due||'z').localeCompare(b.due||'z'));
const activeTasks=allTasks.filter(i=>i.status!=='done');
const priorityCount=activeTasks.filter(i=>i.priority==='high').length;
const doneTasks=allTasks.filter(i=>i.status==='done');
const tasks=taskStatus==='all'?allTasks:taskStatus==='done'?doneTasks:activeTasks;
const filtersActive=category!=='all'||hidden.length>0;
const filteredEmpty={description:t("Essayez une autre catégorie ou affichez tous vos calendriers."),actionLabel:t("Effacer les filtres"),onAction:clearFilters};
const newTaskEmpty={title:t("Une nouvelle idée à noter ?"),description:t("Ajoutez votre première tâche, puis avancez à votre rythme."),actionLabel:t("Nouvelle tâche"),onAction:()=>edit(fresh('task'))};
const taskEmpty=filtersActive?{title:t("Aucune tâche avec ces filtres."),...filteredEmpty}
 :taskStatus==='done'?{title:t("Aucune tâche terminée."),description:t("Les tâches terminées apparaîtront dans cette vue."),actionLabel:t("Voir les tâches à faire"),onAction:()=>setTaskStatus('active')}
 :allTasks.length>0?{title:t("Toutes vos tâches sont terminées."),description:t("Retrouvez les tâches que vous avez déjà terminées."),actionLabel:t("Voir les tâches terminées"),onAction:()=>setTaskStatus('done')}
 :newTaskEmpty;
return <SidebarProvider className="tempo-shell" style={{'--sidebar-width':'17.5rem','--sidebar-width-icon':'4rem'} as React.CSSProperties}><a className="skip-to-content" href="#workspace-content">{t("Aller au contenu")}</a><Toaster richColors position="bottom-right" offset={{bottom:"calc(128px + env(safe-area-inset-bottom))"}} mobileOffset={{bottom:"calc(96px + env(safe-area-inset-bottom))"}}/>
 {!hasMio&&<div className="mio-dock mio-mascot-only">
  <div className="mio-launcher-wrap">
   <span className="mio-tooltip" aria-hidden="true">{t("Mio vocal est inclus dans Tymio Pro.")}</span>
   <button type="button" className="mio-launcher" onClick={startVoice} aria-label={t("Mio vocal · Tymio Pro","Mio voice · Tymio Pro")}>
    <MioCompanion/>
   </button>
  </div>
 </div>}
 <WorkspaceSidebar state={state} page={page} navigation={availableNavigation} anchor={anchor} hidden={hidden} onHidden={setHidden} onMonth={setAnchor} onDay={day=>{setAnchor(day);setView('day');setPage('calendar');}} onPage={setPage} onCreate={()=>edit(fresh(page==='tasks'?'task':'event'))} onMio={()=>setAssistant(true)}/><main className="workspace">
 <header className="workspace-header"><div className="topbar">
  <SidebarTrigger aria-label={t("Ouvrir ou fermer le menu")}/><span className="workspace-breadcrumb">{t("Personnel")} <ChevronRight className="slash" size={14} aria-hidden="true"/><strong>{availableNavigation.find(n=>n.id===page)?.name||(page==='settings'?t("Réglages"):t("Historique"))}</strong></span>
  <WorkspaceSearch open={search} onOpenChange={setSearch} items={visibleItems} timeZone={tz} onEdit={edit}
    allowShortcut={!editor&&!assistant&&!onboardingActive&&!invite}/>
  <button className="workspace-help" onClick={()=>setHelpRequest(n=>n+1)} aria-label={t("Ouvrir le guide de démarrage")}><HelpCircle size={18}/><span>{t("Aide")}</span></button><ThemeToggle/><Inbox onItem={id=>{const item=state.items.find(i=>i.id===id);if(item)edit(item);else toast(t("Cet événement n’est plus accessible."));}} onJoined={async()=>{await load();setPage('groups');}}/><DropdownMenu><DropdownMenuTrigger asChild><button className="workspace-account" aria-label={t("Menu de mon compte")}><span className="avatar">{(state.settings.name==='Mon espace'?'T':state.settings.name[0]).toUpperCase()}</span></button></DropdownMenuTrigger><DropdownMenuContent align="end" className="workspace-account-menu"><DropdownMenuLabel>{t("Mon espace Tymio")}</DropdownMenuLabel><DropdownMenuItem asChild><a href="/business"><Building2 size={15}/>Tymio Business</a></DropdownMenuItem><DropdownMenuItem asChild><a href="/compte">{t("Mon compte")}</a></DropdownMenuItem><DropdownMenuItem asChild><a href="/abonnement">{t("Mon abonnement")}</a></DropdownMenuItem><DropdownMenuItem onSelect={()=>setPage('settings')}>{t("Mes préférences")}</DropdownMenuItem><DropdownMenuItem onSelect={()=>setHelpRequest(n=>n+1)}><HelpCircle size={15}/>{t("Aide et premiers pas")}</DropdownMenuItem><DropdownMenuSeparator/><DropdownMenuItem onSelect={()=>void load()}><RefreshCw size={15}/>{t("Actualiser les données")}</DropdownMenuItem><DropdownMenuItem asChild><a href="/decouvrir">{t("Découvrir Tymio")}</a></DropdownMenuItem></DropdownMenuContent></DropdownMenu>
 </div></header>
 {(!online||error)&&<div className="status-banner" role="alert"><WifiOff size={17}/>{!online?t("Vous êtes hors connexion. Les modifications nécessitent une connexion."):t(error)}<button className="text-btn" onClick={load}>{t("Réessayer")}</button></div>}<GettingStarted key={state.user.id+':'+String(!!state.access?.paid)} state={state} page={page} request={helpRequest} blocked={!!editor||assistant||search||!!invite} onNavigate={setPage} onCreate={()=>edit(fresh('event'))} onCreateTask={()=>edit(fresh('task'))} onAssistant={()=>setAssistant(true)} onActiveChange={setOnboardingActive}/><span className="sr-only" role="status" aria-atomic="true">{title}</span><div className="workspace-body" id="workspace-content" tabIndex={-1} key={page} data-page={page} style={{'--page-direction':direction} as React.CSSProperties}>{page!=='groups'&&
  <div className="title-row">
   <div>
    <p className="eyebrow">{now.toLocaleDateString(intlLocale,{timeZone:tz,weekday:'long',day:'numeric',month:'long'})}</p>
    <h1>{page==='today'&&firstName&&state.settings.name!=='Mon espace'&&!firstName.includes('@')?greeting+' '+firstName:title}</h1>
   </div>
   {['calendar','tasks','today'].includes(page)&&<>
    <button className="btn primary workspace-title-action" aria-label={page==='tasks'?t("Nouvelle tâche"):t("Nouvel événement")} onClick={()=>edit(fresh(page==='tasks'?'task':'event'))}>
     <Plus size={18}/><span>{page==='tasks'?t("Tâche"):t("Événement")}</span>
    </button>
    <div className="filter-row workspace-filters">
     <span className="workspace-timezone">{state.settings.timezone.replace('_',' ')}</span>
     <Pick value={category} onChange={setCategory} label={t("Filtrer par catégorie")} options={[{value:'all',label:t("Toutes les catégories")},...state.settings.categories.map(c=>({value:c.id,label:categoryLabel(c,t),color:c.color}))]}/>
     {page==='tasks'&&<Pick value={taskStatus} onChange={setTaskStatus} label={t("Filtrer les tâches")} options={[{value:'active',label:t("À faire et en cours")},{value:'done',label:t("Terminées")},{value:'all',label:t("Toutes les tâches")}]}/>}
     {filtersActive&&<button className="text-btn workspace-reset" onClick={clearFilters}>{t("Effacer les filtres")}</button>}
    </div>
   </>}
  </div>}
 {page==='calendar'&&hasMio&&<WorkspaceMio onVoice={startVoice} onWrite={()=>setAssistant(true)}/>}
 {page==='calendar'&&<div className="workspace-calendar-layout">
 <div className="workspace-calendar-main"><CalendarView state={state} items={items} anchor={anchor} setAnchor={setAnchor} view={view} setView={setView} onEdit={edit} onCreate={(d,h)=>edit(fresh('event',d,h))}/></div>
 <WorkspaceContext state={state} items={items} tasks={activeTasks} anchor={anchor} onChoose={day=>{setAnchor(day);setView('day');}} onEdit={edit} onTasks={()=>setPage('tasks')}/>
</div>} {page==='tasks'&&<><div className="task-overview" aria-label={t("Résumé de vos tâches")}><div><ListTodo size={18} aria-hidden="true"/><span><MotionNumber value={activeTasks.length}/><small>{t("Actives","Active")}</small></span></div><div><Flag size={18} aria-hidden="true"/><span><MotionNumber value={priorityCount}/><small>{t("Prioritaires")}</small></span></div><div><CircleCheck size={18} aria-hidden="true"/><span><MotionNumber value={doneTasks.length}/><small>{t("Terminées")}</small></span></div></div><ItemList items={tasks} state={state} onEdit={edit} onComplete={complete} onPlan={plan} emptyState={taskEmpty}/></>}
 {page==='today'&&<TodayDashboard state={state} items={items} tasks={activeTasks}
  onChanged={load} onDocument={id=>{setDocumentId(id);setPage('documents');}}
  onEdit={edit} onComplete={complete} onPlan={plan} onCalendar={()=>setPage('calendar')} onTasks={()=>setPage('tasks')}
  onEvent={()=>edit(fresh('event'))} onTask={()=>edit(fresh('task'))}
  filteredEmpty={filtersActive?filteredEmpty:undefined}
  taskEmpty={filtersActive?{title:t("Aucune tâche à faire avec ces filtres."),...filteredEmpty}:allTasks.length?{title:t("Toutes vos tâches sont terminées."),description:t("Vos nouvelles tâches apparaîtront ici."),actionLabel:t("Nouvelle tâche"),onAction:()=>edit(fresh('task'))}:newTaskEmpty}/>}
 {page==='professional'&&<ProfessionalCalendar state={state} reload={load} onEdit={edit} onCreate={(id,day,hour)=>edit(fresh('event',day,hour,id))}/>} {page==='groups'&&<GroupWorkspace onCalendar={setActiveCalendar} onEdit={edit} state={state} reload={load} onCreateEvent={(id,day,hour)=>edit(fresh('event',day,hour,id))}/>} {page==='documents'&&<MailDocuments initialDocumentId={documentId} state={state} onReminder={edit}/>} {page==='settings'&&<SettingsView state={state} reload={load}/>} {page==='history'&&<HistoryView state={state} reload={load}/>}</div><nav ref={mobileTrack} className="workspace-mobile-nav" aria-label={t("Navigation rapide")}>{availableNavigation.filter(n=>mobilePages.includes(n.id)).map(({id,name,icon:Icon})=><button key={id} aria-current={page===id?'page':undefined} onClick={()=>setPage(id)}><Icon size={20}/><span>{name}</span></button>)}{hasMio&&<button className="workspace-mobile-mio" onClick={()=>setAssistant(true)} aria-label={t("Ouvrir Mio")}><img src="/tymio-logo.png" alt="" width={25} height={29}/><span>Mio</span></button>}</nav></main>{editor&&<EventEditor key={editor.id+(editor.occurrence||'')} item={editor} state={state} proposal={!!proposalEdit} focusOnClose={editorOrigin.current} onClose={()=>{
 editorOrigin.current=null;
 setEditor(null);
 if(proposalEdit){
  setProposalEdit(null);
  setAssistant(true);
 }
}} onSave={proposalEdit?async item=>proposalEdit.update(item):save} onDelete={remove}/>}{hasMio&&<AssistantPanel key={state.user.id} calendarId={page==='groups'?activeCalendar:undefined} ref={assistantRef} open={assistant} onOpen={()=>setAssistant(true)} onClose={()=>setAssistant(false)} state={state} onApply={apply}
 onVerify={async p=>{
  const result=await verifyMioProposal(p,undefined,state.user.id);
  if(result.status==='confirmed'){
   if(p.operation==='save')setLastId(result.receipt.itemId);
   else setLastId(id=>id===result.receipt.itemId?undefined:id);
   void load();
  }
  return result;
 }}
 onEdit={(item,update)=>{editorOrigin.current=null;setProposalEdit({update});setAssistant(false);setEditor(item);}}
 onHistory={()=>{setAssistant(false);setPage('history');}} lastId={lastId} onToday={()=>{setAssistant(false);setPage('today');}} onDocuments={id=>{setDocumentId(id);setAssistant(false);setPage('documents');}}/>}<EventNotes enabled={!!state.access?.voiceNotes&&!onboardingActive} canDictate={hasMio} serverTranscription={state.ai}/><Dialog open={!!invite} onOpenChange={v=>{if(!v){clearInvite();}}}><DialogContent><DialogHeader><DialogTitle>{t("Rejoindre un calendrier")}</DialogTitle><DialogDescription>{t("Acceptez l’invitation pour accéder au calendrier partagé.")}</DialogDescription></DialogHeader><button className="btn primary" disabled={joining} onClick={async()=>{setJoining(true);try{await api('calendars',{action:'join',token:invite});await load();clearInvite();setPage('groups');toast.success(t("Vous avez rejoint le calendrier."));}catch(e){toast.error(t((e as Error).message));}finally{setJoining(false);}}}>{t("Accepter l’invitation")}</button></DialogContent></Dialog></SidebarProvider>;
}
