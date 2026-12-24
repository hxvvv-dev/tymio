'use client';
import {DictationIcon,Tick} from './ui-transitions';
import {useI18n} from '@/components/language-provider';
import {forwardRef,useCallback,useEffect,useLayoutEffect,useImperativeHandle,useRef,useState} from 'react';
import {ArrowUp,CalendarDays,ChevronDown,Clock3,History,Keyboard,Mail,MicOff,Plus,Square,Volume2,VolumeX,X} from 'lucide-react';
import {type AppState,type Item} from '@/lib/tempo-types';
import {type Reply,type Proposal} from '@/lib/assistant';
import {MioActionError,type MioVerification} from '@/lib/mio-action-client';
import {MioVoiceSession,type MioState} from '@/lib/mio-voice';
import {calendarLabel} from '@/lib/i18n/workspace';
import {MioBeam, MioVoiceGlow} from './mio-beam';
import {MioAvatar} from './mio-avatar';

type ActionStatus='failed'|'uncertain'|'conflict';
type Message={
 role:'user'|'assistant';text:string;proposals?:Proposal[];appliedCount?:number;
 actionStatus?:ActionStatus;actionNotice?:string;superseded?:boolean;cancelled?:boolean;
 needsClarification?:boolean;
 openToday?:boolean;documentId?:string;documents?:{id:string;subject:string}[];openDocuments?:boolean;
};
export type MioHandle={startListening:()=>void;setState:(state:MioState)=>void;setVoiceLevel:(level:number)=>void;stop:()=>void};
type Props={
 open:boolean;onOpen:()=>void;onClose:()=>void;state:AppState;
 onApply:(p:Proposal)=>Promise<void>;onVerify:(p:Proposal)=>Promise<MioVerification>;
 onEdit:(item:Item,update:(item:Item)=>void)=>void;onHistory:()=>void;
 lastId?:string;calendarId?:string;onToday?:()=>void;onDocuments?:(id?:string)=>void;
};
const captions:Record<MioState,string>={idle:'Parler à Mio',hover:'Parler à Mio',activating:'Ouverture du micro…',listening:'Je vous écoute…',thinking:'Mio réfléchit…',speaking:'Mio vous répond…'};
function pendingProposals(message:Message){
 return message.superseded?[]:message.proposals?.slice(message.appliedCount??0)??[];
}
export const MioAssistant=forwardRef<MioHandle,Props>(function MioAssistant({open,onOpen,onClose,state,onApply,onVerify,onEdit,onHistory,lastId,calendarId,onDocuments,onToday},ref){
 const {t,intlLocale,locale}=useI18n();
 const [messages,setMessages]=useState<Message[]>([]),[input,setInput]=useState(''),[busy,setBusy]=useState(false),[voice,setVoice]=useState(state.settings.voice),[phase,setPhase]=useState<MioState>('idle'),[level,setLevel]=useState(0),[hover,setHover]=useState(false),[notice,setNotice]=useState(''),[serviceNotice,setServiceNotice]=useState(''),[confirmed,setConfirmed]=useState(false);
 const session=useRef<MioVoiceSession|null>(null),request=useRef<AbortController|null>(null),epoch=useRef(0),locked=useRef(false),sendRef=useRef<(text:string)=>void>(()=>{}),bottom=useRef<HTMLSpanElement>(null),launcher=useRef<HTMLButtonElement>(null),composer=useRef<HTMLTextAreaElement>(null);
 const actionLocked=useRef(false);
 const [actionWork,setActionWork]=useState<{index:number;mode:'apply'|'verify'}|null>(null);
 const working=busy||actionWork!==null;
 const [collapsed,setCollapsed]=useState(false);
 const [shortcuts,setShortcuts]=useState(false);
 const [voiceNotice,setVoiceNotice]=useState('');
 const shortcutButton=useRef<HTMLButtonElement>(null);
 const showThread=messages.length>0&&!collapsed;
 const active=phase==='listening'||phase==='activating';
 const waiting=busy||phase==='thinking';
 const canStop=waiting||(phase==='speaking'&&!input.trim());
 const status=actionWork?(actionWork.mode==='verify'?t('Vérification en cours…'):t('Enregistrement en cours…'))
   :phase==='idle'||phase==='hover'?'':t(captions[phase]);
 const dictationLabel=active?t('Terminer la dictée','Finish dictation'):t('Dicter à Mio');
 useEffect(()=>{if(!confirmed)return;const timer=setTimeout(()=>setConfirmed(false),1600);return()=>clearTimeout(timer);},[confirmed]);
 const returnFocus=useRef<HTMLElement|null>(null);
 useEffect(()=>{
  if(!open||!shortcuts)return;
  const dismiss=(event:Event)=>{
   if(event.target instanceof Node&&!shortcutButton.current?.parentElement?.contains(event.target))setShortcuts(false);
  };
  document.addEventListener('pointerdown',dismiss);
  document.addEventListener('focusin',dismiss);
  return ()=>{
   document.removeEventListener('pointerdown',dismiss);
   document.removeEventListener('focusin',dismiss);
  };
 },[open,shortcuts]);
 useLayoutEffect(()=>{
  if(!open)return;
  returnFocus.current=document.activeElement instanceof HTMLElement?document.activeElement:null;
  const frame=requestAnimationFrame(()=>{
   const field=composer.current;
   // Opening the microphone shouldn't also bring up a phone keyboard.
   const dialogue=field?.closest<HTMLElement>('[role="dialog"]');
   (dialogue?.dataset.listening==='true'?dialogue:field)?.focus({preventScroll:true});
  });
  return()=>cancelAnimationFrame(frame);
 },[open]);
 const visual=phase==='idle'&&hover?'hover':phase;
 const cancelRequest=useCallback(()=>{
  epoch.current++;
  request.current?.abort();
  request.current=null;
 },[]);
 const stop=useCallback(()=>{
  cancelRequest();
  session.current?.cancel();
  locked.current=false;
  setBusy(false);
  setPhase('idle');
  setLevel(0);
 },[cancelRequest]);
 function close(){
  stop();
  setShortcuts(false);
  setVoiceNotice('');
  setCollapsed(!messages.some(message=>pendingProposals(message).length));
  onClose();
  requestAnimationFrame(()=>{
   const mobile=document.querySelector<HTMLElement>('.workspace-mobile-mio');
   const target=[returnFocus.current,launcher.current,mobile].find(el=>
    el?.isConnected&&el!==document.body&&el.getClientRects().length);
   target?.focus({preventScroll:true});
  });
 }
 useEffect(()=>{
  const mic=new MioVoiceSession({
   state:setPhase,level:setLevel,error:setVoiceNotice,
   transcript:(text,final)=>{setInput(text);if(final)sendRef.current(text);},
  });
  session.current=mic;
  return()=>{cancelRequest();mic.cancel();session.current=null;};
 },[cancelRequest]);
 useEffect(()=>{if(!open)stop();},[open,stop]);
 useEffect(()=>{if(open&&showThread)bottom.current?.scrollIntoView({block:'nearest',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});},[messages,busy,open,showThread,serviceNotice]);
 useEffect(()=>{const hide=()=>{if(document.hidden)stop();};document.addEventListener('visibilitychange',hide);return()=>document.removeEventListener('visibilitychange',hide);},[stop]);
 function listen(){if(locked.current||actionLocked.current)return;setNotice('');setVoiceNotice('');setShortcuts(false);onOpen();void session.current?.listen(state.ai);}
 useImperativeHandle(ref,()=>({startListening:listen,setState:setPhase,setVoiceLevel:setLevel,stop}));
 async function send(text=input){
  if(!text.trim()||locked.current||actionLocked.current)return;
  setShortcuts(false);
  setCollapsed(false);
  setVoiceNotice('');
  // An explicit draft cancellation is local: never reinterpret it as deleting an event.
  const cancelDraft=/(?:^cancel(?: the (?:proposal|draft))?$)|(?:^never mind$)|^(?:non|annule|laisse tomber|oublie)(?:\s+(?:ca|cela|la proposition|le brouillon|ce brouillon))?[.!?]*$/.test(text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim());
  if(cancelDraft){
   stop();setNotice('');setInput('');
   const pending=messages.filter(m=>pendingProposals(m).length);
   const answer=pending.some(m=>m.actionStatus==='uncertain')
    ?t("La proposition est retirée. Consultez l’historique pour vérifier le résultat de l’envoi précédent.")
    :pending.length?t("D’accord, je retire les propositions restantes."):t("Aucune proposition en attente.");
   setMessages(previous=>[...previous.map(m=>pendingProposals(m).length?{...m,superseded:true,cancelled:true}:m),{role:'user',text},{role:'assistant',text:answer}]);
   if(voice)session.current?.speak(answer);
   return;
  }
  session.current?.cancel();locked.current=true;const current=++epoch.current,controller=new AbortController();request.current=controller;
  setNotice('');setInput('');setMessages(m=>[...m,{role:'user',text}]);setBusy(true);setPhase('thinking');
  try{
   const pending=[...messages].reverse().find(m=>!m.actionStatus&&pendingProposals(m).length);
   const response=await fetch('/api/assistant',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({message:text,lastId,calendarId,context:messages.slice(-8).map(m=>({role:m.role,text:m.text})),pending:pending?pendingProposals(pending):[]}),signal:controller.signal});
   const answer:Reply&{error?:string;serviceNotice?:string;openToday?:boolean;documentId?:string;documents?:{id:string;subject:string}[];openDocuments?:boolean}=await response.json();
   if(current!==epoch.current)return;if(!response.ok)throw new Error(answer.error||t("Mio est momentanément indisponible."));
   setServiceNotice(answer.serviceNotice||'');
   const msg:Message={
    role:'assistant',text:answer.proposals.length?t("Vérifiez la proposition avant de confirmer."):answer.message,
    proposals:answer.proposals,needsClarification:answer.needsClarification,openToday:answer.openToday,documentId:answer.documentId,
    documents:answer.documents,openDocuments:answer.openDocuments,
   };
   setMessages(previous=>[
    ...previous.map(m=>answer.proposals.length&&pendingProposals(m).length&&m.actionStatus!=='uncertain'?{...m,superseded:true}:m),
    msg,
   ]);
   setPhase('idle');if(voice)session.current?.speak(msg.text);
  }catch(e){if(current===epoch.current){setNotice((e as Error).message);setInput(text);setPhase('idle');}}
  finally{if(current===epoch.current){locked.current=false;setBusy(false);request.current=null;}}
 }
 sendRef.current=text=>void send(text);
 function updateMessage(index:number,changes:Partial<Message>){
  setMessages(previous=>previous.map((m,i)=>i===index?{...m,...changes}:m));
 }
 async function runAction(index:number,mode:'apply'|'verify'){
  const message=messages[index];
  if(locked.current||actionLocked.current||!message)return;
  const pending=pendingProposals(message);
  if(!pending.length||(mode==='apply'&&(message.actionStatus==='uncertain'||message.actionStatus==='conflict')))return;
  session.current?.cancel();
  actionLocked.current=true;
  setActionWork({index,mode});
  let completed=message.appliedCount??0;
  try{
   if(mode==='verify'){
    const result=await onVerify(pending[0]);
    if(result.status!=='confirmed'){
     updateMessage(index,{actionStatus:result.status==='unchanged'?undefined:result.status,actionNotice:result.message});
     return;
    }
    completed++;
   }else{
    for(const proposal of pending){
     await onApply(proposal);
     completed++;
    }
   }
   updateMessage(index,{appliedCount:completed,actionStatus:undefined,actionNotice:undefined});
   setConfirmed(true);
  }catch(error){
   updateMessage(index,{
    appliedCount:completed,
    actionStatus:error instanceof MioActionError&&error.resultUncertain?'uncertain':'failed',
    actionNotice:error instanceof Error?error.message:t("Impossible de vérifier cette action."),
   });
  }finally{
   actionLocked.current=false;
   setActionWork(null);
  }
 }
 function editProposal(index:number,proposalIndex:number,proposal:Proposal){
  if(actionLocked.current||locked.current)return;
  stop();
  onEdit(proposal.item,item=>{
   setMessages(previous=>previous.map((m,i)=>i===index?{
    ...m,
    proposals:m.proposals?.map((p,j)=>j===proposalIndex?{...p,item}:p),
    actionStatus:undefined,
    actionNotice:undefined,
   }:m));
  });
 }
 const stopDictation=()=>phase==='listening'?session.current?.stopListening():stop();
 const toggleThread=()=>{
  setCollapsed(!collapsed);
  composer.current?.focus({preventScroll:true});
 };
 const shortcutsList=[
   [CalendarDays,t('Mon prochain rendez-vous','My next appointment'),t('À quelle heure est mon prochain rendez-vous ?','When is my next appointment?')],
   [Clock3,t('Trouver un créneau'),t('Trouve un créneau de 30 minutes')],
   [Mail,t('Mes nouveaux mails','My new emails'),t('Mes nouveaux mails','Show my new emails')],
 ] as const;
 return <div className="mio-dock" data-open={open}>
  {open&&<section className="mio-prompt" id="mio-dialog" role="dialog" aria-modal="false" aria-label="Mio" tabIndex={-1}
    data-listening={active}
    onKeyDown={e=>{
      if(e.key!=='Escape')return;
      e.stopPropagation();
      if(shortcuts){setShortcuts(false);shortcutButton.current?.focus();}
      else close();
    }}>
   {showThread&&<div className="mio-panel mio-thread" id="mio-thread">
    <div className="mio-thread-head">
     <MioAvatar state={visual} voiceLevel={level} confirmed={confirmed}/>
     <strong>Mio</strong>
     <button type="button" className="mio-plain" aria-label={t('Réduire la conversation','Collapse conversation')} onClick={toggleThread}><ChevronDown size={18}/></button>
    </div>
    <div className="mio-conversation" role="log" aria-live="polite" aria-relevant="additions text">
    {messages.map((m,i)=>{
     const pending=pendingProposals(m);
     const completed=m.appliedCount??0;
     const verifying=m.actionStatus==='uncertain';
     const canApply=pending.length>0&&!verifying&&m.actionStatus!=='conflict';
     const actionLabel=pending.length>1?t("Confirmer les changements"):pending[0]?.operation==='delete'?t("Confirmer la suppression"):t("Confirmer la proposition");
     return <div key={i} className={'message '+m.role}>
      {m.needsClarification&&<p className="mio-proposal-status">{t("À préciser")}</p>}
      <p>{m.text}</p>
      {m.proposals?.length===0&&<small className="mio-proposal-status">{t("Aucune modification du calendrier par cette réponse.")}</small>}
      {m.openToday&&<button className="btn" onClick={()=>{stop();onToday?.();}}>{t("Voir ma liste du jour")}</button>}
      {m.documents?.map(doc=><button key={doc.id} className="btn" onClick={()=>{stop();onDocuments?.(doc.id);}}>{doc.subject}</button>)}
      {m.openDocuments&&<button className="btn" onClick={()=>{stop();onDocuments?.(m.documentId);}}>{t("Ouvrir Documents")}</button>}
      {m.proposals?.map((p,j)=>{
       const {item}=p;
       const calendar=state.calendars.find(c=>c.id===item.calendarId);
       return <div className="proposal" key={item.id}>
        <small>{p.operation==='delete'?t("SUPPRESSION"):item.version?t("MODIFICATION"):t("CRÉATION")}</small>
        <strong>{item.title}</strong>
        <span>{calendar?.shared?t("Calendrier partagé ·")+" ":''}{calendar?calendarLabel(calendar,t):t("Calendrier indisponible")}</span>
        <span>{item.start
         ?`${new Date(item.start).toLocaleString(intlLocale,{timeZone:item.timezone,dateStyle:'full',timeStyle:'short'})} · ${item.duration} min · ${item.timezone}`
         :item.due?t('Échéance le ','Due ')+`${new Date(item.due+'T12:00:00Z').toLocaleDateString(intlLocale,{timeZone:'UTC',dateStyle:'long'})}`:t("Tâche à planifier")}</span>
        {calendar?.shared&&j>=completed&&!m.superseded&&<span>{p.operation==='delete'
         ?t("Cet élément sera retiré pour les membres du calendrier.")
         :t("Cet élément et les notes de sa fiche seront visibles par les membres du calendrier.")}</span>}
        {calendar?.shared&&p.operation==='save'&&j>=completed&&!m.superseded&&<>
         {item.location&&<span>{t("Lieu ·")} {item.location}</span>}
         {item.participants.length>0&&<span>{t("Participants ·")} {item.participants.join(', ')}</span>}
         {item.notes&&<span className="whitespace-pre-wrap">{t("Notes ·")} {item.notes}</span>}
        </>}
        {j<completed?<span className="applied"><Tick size={15} success/>{t("Effectué")}</span>
         :canApply&&p.operation==='save'&&<button className="text-btn" disabled={working} onClick={()=>editProposal(i,j,p)}>{t("Modifier la proposition")}</button>}
       </div>;
      })}
      {m.superseded&&<span className="mio-proposal-status">{m.cancelled?t("Proposition retirée."):t("Proposition remplacée par la suite de la conversation.")}</span>}
      {pending.length>0&&<p className="mio-proposal-status">
       {actionWork?.index===i?t("En cours"):verifying?t("Résultat à vérifier"):m.actionStatus==='conflict'?t("Proposition à revoir"):m.actionStatus==='failed'?t("Échec"):t("À confirmer")}
       {completed>0&&(locale==='en'?` · ${completed} of ${m.proposals?.length} completed`:` · ${completed} sur ${m.proposals?.length} effectués`)}
      </p>}
      {m.actionNotice&&<p className="mio-notice">{t(m.actionNotice)}</p>}
      {canApply&&<button className="btn primary" disabled={working} onClick={()=>void runAction(i,'apply')}>{actionLabel}</button>}
      {verifying&&!m.superseded&&<button className="btn primary" disabled={working} onClick={()=>void runAction(i,'verify')}>{t("Vérifier le résultat")}</button>}
      {(completed>0||verifying||m.actionStatus==='conflict')&&<button className="btn" disabled={working} onClick={()=>{stop();onHistory();}}>{t("Voir l’historique")}</button>}
     </div>;
    })}
     {serviceNotice&&<p className="mio-service-notice" role="status">{t(serviceNotice)}</p>}
     <span ref={bottom} className="mio-thread-end"/>
    </div>
   </div>}
   <div className="mio-prompt-rim">
    <MioBeam variant="field" radius={22}/>
    <form className="mio-entry" onSubmit={e=>{e.preventDefault();if(!active&&!waiting)void send();}}>
     {(phase==='listening'||phase==='speaking'||waiting)&&
       <MioVoiceGlow level={level} processing={waiting} radius={20.5}/>}
     <div className="mio-entry-top">
      <textarea ref={composer} rows={1} maxLength={3000} aria-label={t('Votre demande à Mio')}
        placeholder={status||t('Écrivez à Mio…')} value={input} readOnly={active}
        onChange={e=>{setInput(e.target.value);if(voiceNotice)setVoiceNotice('');}}
        onKeyDown={e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.nativeEvent.isComposing){e.preventDefault();if(!active&&!waiting)void send();}}}/>
      {messages.length>0&&collapsed&&<button type="button" className="mio-plain" aria-label={t('Afficher la conversation','Show conversation')} onClick={toggleThread}><History size={17}/></button>}
      <button type="button" className="mio-plain" aria-label={t('Fermer Mio et arrêter le micro')} onClick={close}><X size={17}/></button>
     </div>
     <span className="sr-only" role="status">{status}</span>
     {(notice||voiceNotice)&&<p className="mio-feedback" role="alert">
      {voiceNotice&&<MicOff size={14} aria-hidden="true"/>}
      {t(voiceNotice||notice)}
     </p>}
     <div className="mio-entry-actions">
      <div className="mio-shortcuts">
       <button type="button" ref={shortcutButton} className="mio-round" disabled={active||working||waiting}
         aria-expanded={shortcuts} aria-controls={shortcuts?'mio-shortcuts':undefined}
         aria-label={t('Raccourcis de Mio','Mio shortcuts')} onClick={()=>setShortcuts(!shortcuts)}><Plus size={19}/></button>
       {shortcuts&&<div className="mio-choices" id="mio-shortcuts" role="group" aria-label={t('Raccourcis de Mio','Mio shortcuts')}>
        {shortcutsList.map(([Icon,label,question])=><button type="button" key={label} onClick={()=>{
          composer.current?.focus({preventScroll:true});void send(question);
        }}><Icon size={16} aria-hidden="true"/>{label}</button>)}
       </div>}
      </div>
      <button type="button" className="mio-pill" aria-pressed={voice}
        aria-label={voice?t('Couper la voix de Mio'):t('Activer la voix de Mio')}
        title={voice?t('Couper la voix de Mio'):t('Activer la voix de Mio')}
        onClick={()=>{setVoice(!voice);if(voice&&phase==='speaking')session.current?.cancel();}}>
        {voice?<Volume2 size={16}/>:<VolumeX size={16}/>}<span>{t('Voix','Voice')}</span>
      </button>
      <button type="button" className="mio-pill mio-dictate" aria-label={dictationLabel} disabled={working||waiting}
        aria-pressed={active} onClick={()=>active?stopDictation():listen()}>
        <DictationIcon active={active}/>{active?t('Terminer','Finish'):t('Dicter','Dictate')}
      </button>
      {canStop?<button key="stop" type="button" className="mio-round mio-submit" aria-label={t('Arrêter')} onClick={stop}>
        <Square size={14} fill="currentColor"/>
      </button>:<button key="send" type="submit" className="mio-round mio-submit" disabled={working||active||!input.trim()} aria-label={t('Envoyer à Mio')}>
        <ArrowUp size={19} strokeWidth={2.25}/>
      </button>}
     </div>
    </form>
   </div>
  </section>}
  <div className="mio-launcher-row"><button className="mio-write" aria-label={t("Écrire à Mio")} onClick={()=>{onOpen();requestAnimationFrame(()=>composer.current?.focus());}}><Keyboard size={17}/></button><div className="mio-launcher-wrap"><span className="mio-tooltip" role="status">{t(captions[visual])}</span><button ref={launcher} className="mio-launcher" aria-label={active?t("Terminer la dictée avec Mio"):busy?t("Arrêter la demande à Mio"):t("Parler à Mio")} aria-expanded={open} aria-controls={open?'mio-dialog':undefined} aria-haspopup="dialog" onMouseEnter={()=>setHover(true)} onMouseLeave={()=>setHover(false)} onFocus={()=>setHover(true)} onBlur={()=>setHover(false)} onClick={()=>{if(busy)stop();else if(phase==='listening')session.current?.stopListening();else if(phase==='activating')stop();else listen();}}><MioAvatar state={visual} voiceLevel={level} confirmed={confirmed}/><span className="mio-activation-ring" data-active={phase==='activating'}/></button></div></div>
 </div>;
});
