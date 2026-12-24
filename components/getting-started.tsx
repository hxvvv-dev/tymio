'use client';
import {useI18n} from '@/components/language-provider';

import {useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,BookOpen,CalendarDays,Check,CheckCheck,HelpCircle,Settings2,Sparkles,Users,X} from 'lucide-react';
import {Dialog,DialogContent,DialogDescription,DialogHeader,DialogTitle} from './ui/dialog';
import {useOnboarding} from '@/hooks/use-onboarding';
import {onboardingGuide} from '@/lib/onboarding-guide';
import type {AppState} from '@/lib/tempo-types';
import type {OnboardingStep} from '@/lib/onboarding';

type Props={state:AppState;page:string;request:number;blocked:boolean;onNavigate:(page:string)=>void;onCreate:()=>void;onCreateTask:()=>void;onAssistant:()=>void;onActiveChange:(active:boolean)=>void};

export function GettingStarted({state,page,request,blocked,onNavigate,onCreate,onCreateTask,onAssistant,onActiveChange}:Props){
 const {t}=useI18n();
 const {record,error,update,retry}=useOnboarding(state.access?.paid?'paid':'free');
 const steps=onboardingGuide(state.access);
 const [phase,setPhase]=useState<'closed'|'modal'|'tour'>('closed');
 const [stepId,setStepId]=useState<OnboardingStep>('calendar');
 const [highlightFound,setHighlightFound]=useState(false);
 const guideHeading=useRef<HTMLHeadingElement>(null),opener=useRef<HTMLElement|null>(null);
 const afterClose=useRef<(()=>void)|null>(null),phaseRef=useRef(phase);phaseRef.current=phase;
 const lastRequest=useRef(request);
 const index=Math.max(0,steps.findIndex(step=>step.id===stepId)),step=steps[index];
 const paused=blocked;
 const seenTour=record?.status==='completed';
 const owned=new Set(state.calendars.filter(c=>c.role==='owner').map(c=>c.id));
 const hasEvent=state.items.some(i=>i.kind==='event'&&owned.has(i.calendarId));
 const checklist=[
  {id:'tour',icon:BookOpen,title:t("Découvrir mon espace"),detail:t("Une visite courte, à votre rythme."),done:seenTour,action:()=>start(true)},
  {id:'event',icon:CalendarDays,title:t("Créer mon premier rendez-vous"),detail:t("Un titre, un horaire et un rappel."),done:hasEvent,action:onCreate},
  ...(state.access?.tasks?[{id:'task',icon:CheckCheck,title:t("Noter une première tâche"),detail:t("Gardez une priorité à portée de main."),done:state.items.some(i=>i.kind==='task'&&owned.has(i.calendarId)),action:onCreateTask}]:[]),
  {id:'group',icon:Users,title:t("Découvrir les calendriers partagés"),detail:t("Pour la famille, une équipe ou un projet."),done:state.calendars.some(c=>!!c.shared),action:()=>onNavigate('groups')},
 ];
 const done=checklist.filter(item=>item.done).length;

 function rememberOpener(){opener.current=document.activeElement instanceof HTMLElement?document.activeElement:null;}
 function restoreFocus(){if(opener.current?.isConnected)opener.current.focus({preventScroll:true});}
 function showHelp(){rememberOpener();setPhase('modal');}
 function start(restart=false){
  const saved=!restart&&record?.status!=='completed'&&record?.step!=='welcome'?record?.step:undefined;
  const next=steps.find(s=>s.id===saved)?.id||'calendar';
  update('start',next);setStepId(next);setPhase('tour');
 }
 function pause(){update('dismiss',stepId);setPhase('closed');requestAnimationFrame(restoreFocus);}
 function finish(){update('complete','ready');setPhase('closed');onNavigate('calendar');requestAnimationFrame(restoreFocus);}
 function go(next:number){const value=steps[next];if(!value)return;setStepId(value.id);update('progress',value.id);}
 function act(action:()=>void){
  if(phase==='tour'){update('dismiss',stepId);setPhase('closed');requestAnimationFrame(()=>{restoreFocus();action();});}
  else {afterClose.current=action;setPhase('closed');}
 }

 useEffect(()=>{onActiveChange(phase!=='closed');return()=>onActiveChange(false);},[phase,onActiveChange]);
 useEffect(()=>{
  if(request===lastRequest.current)return;
  lastRequest.current=request;showHelp();
 },[request]);
 useEffect(()=>{
  if(phase!=='tour'||paused)return;
  onNavigate(step.page);
 },[phase,step.id,step.page,paused,onNavigate]);
 useEffect(()=>{
  if(phase!=='tour'||paused||page!==step.page)return;
  setHighlightFound(false);
  const element=document.querySelector<HTMLElement>(step.target);
  const target=element??document.querySelector<HTMLElement>('#workspace-content');
  if(!target)return;
  target.dataset.tourHighlight='true';setHighlightFound(true);
  target.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  const frame=requestAnimationFrame(()=>guideHeading.current?.focus({preventScroll:true}));
  return()=>{delete target.dataset.tourHighlight;cancelAnimationFrame(frame);};
 },[phase,step.id,step.target,step.page,page,paused]);
 useEffect(()=>{
  if(phase!=='tour'||paused)return;
  const escape=(event:KeyboardEvent)=>{
   if(event.key!=='Escape'||event.defaultPrevented||document.querySelector('[data-ui-overlay="dialog"][data-state="open"],[role="listbox"],[role="menu"]'))return;
   event.preventDefault();pause();
  };
  window.addEventListener('keydown',escape);
  return()=>window.removeEventListener('keydown',escape);
 },[phase,paused,stepId,update]);

 const errorNotice=error&&<p className="onboarding-error" role="status">{t(error)} <button type="button" onClick={retry}>{t("Réessayer")}</button></p>;
 return <>
  {record&&!record.checklistHidden&&<aside className="onboarding-nudge" aria-label={t("Premiers pas dans Tymio")} hidden={phase!=='closed'}>
   <span className="onboarding-nudge-icon"><BookOpen size={19}/></span>
   <div>
    {hasEvent?<><strong>{done===checklist.length?t("Vos premiers pas sont faits."):t("Prenez vos marques dans Tymio.")}</strong><p>{done} / {checklist.length} {t("étapes · Retrouvez vos aides de démarrage.")}</p></>:<><strong>{t("Votre premier rendez-vous")}</strong><p>{t("Ajoutez un titre et un horaire. Retrouvez le guide dans Aide.")}</p></>}
   </div>
   <button type="button" className={hasEvent?'btn':'btn primary'} onClick={hasEvent?showHelp:onCreate}>{hasEvent?t("Mes premiers pas"):t("Créer un rendez-vous")}</button>
   <button type="button" className="icon-btn" aria-label={t("Masquer l’aide de démarrage")} onClick={()=>update('hide_checklist')}><X size={16}/></button>
  </aside>}
  {phase==='closed'&&errorNotice}
  <Dialog open={phase==='modal'&&!paused} onOpenChange={open=>{if(!open)setPhase('closed');}}><DialogContent className="onboarding-dialog" onCloseAutoFocus={event=>{
   event.preventDefault();
   const action=afterClose.current;afterClose.current=null;
   if(phaseRef.current==='tour')guideHeading.current?.focus({preventScroll:true});
   else {restoreFocus();action?.();}
  }}>
    <DialogHeader><p className="onboarding-eyebrow">{t("À VOTRE RYTHME")}</p><DialogTitle>{t("Vos premiers pas.")}</DialogTitle><DialogDescription>{t("Quelques repères pour vous sentir chez vous. Choisissez ce qui vous est utile.")}</DialogDescription></DialogHeader>
    <div className="onboarding-checklist-progress"><span>{done} {t("sur")} {checklist.length} {t("étapes réalisées")}</span><div role="progressbar" aria-label={t("Progression des premiers pas")} aria-valuemin={0} aria-valuemax={checklist.length} aria-valuenow={done}><i style={{width:`${done/checklist.length*100}%`}}/></div></div>
    <div className="onboarding-checklist">{checklist.map(({id,icon:Icon,title,detail,done,action})=><button type="button" key={id} onClick={()=>id==='tour'?start(seenTour):act(action)}><span className={'onboarding-check'+(done?' is-done':'')}>{done?<Check size={18}/>:<Icon size={18}/>}</span><span><strong>{title}</strong><small>{detail}{done&&<span className="sr-only"> {t("Étape réalisée.")}</span>}</small></span><ArrowRight size={16}/></button>)}</div>
    <div className="onboarding-help-links">{state.access?.ai&&<button className="text-btn" onClick={()=>act(onAssistant)}><Sparkles size={16}/> {t("Écrire à Mio")}</button>}<button className="text-btn" onClick={()=>act(()=>onNavigate('settings'))}><Settings2 size={16}/> {t("Mes préférences")}</button></div>
    {errorNotice}<div className="onboarding-modal-actions"><button className="btn" onClick={()=>setPhase('closed')}>{t("Fermer")}</button><button className="btn primary" onClick={()=>start(seenTour)}>{seenTour?t("Revoir la visite"):record?.step&&record.step!=='welcome'?t("Reprendre la visite"):t("Commencer la visite")}</button></div>
    {record?.checklistHidden&&<button className="onboarding-restore" onClick={()=>update('show_checklist')}>{t("Réafficher l’encart Premiers pas")}</button>}
  </DialogContent></Dialog>
  {phase==='tour'&&!paused&&<section className="onboarding-tour" role="dialog" aria-modal="false" aria-labelledby="onboarding-step-title" aria-describedby="onboarding-step-description">
   <div className="onboarding-tour-top"><span><img src="/tymio-logo.png" alt="" width={26} height={31}/> {t("MIO VOUS GUIDE")}</span><button className="icon-btn" onClick={pause} aria-label={t("Mettre la visite en pause")}><X size={17}/></button></div>
   <div className="onboarding-step-dots" aria-label={`${t('Étape')} ${index+1} ${t('sur')} ${steps.length}`}>{steps.map((s,i)=><i key={s.id} data-active={i<=index}/>)}</div>
   <div key={step.id} className="onboarding-step-copy"><p className="onboarding-eyebrow">{index+1} / {steps.length} · {t(step.label)}</p><h2 id="onboarding-step-title" ref={guideHeading} tabIndex={-1}>{t(step.title)}</h2><p id="onboarding-step-description">{t(step.description)}</p><ul>{step.tips.map(tip=><li key={tip}><Check size={15}/><span>{t(tip)}</span></li>)}</ul>
    {step.action&&<button className="onboarding-try" onClick={()=>act(step.action==='event'?onCreate:onAssistant)}>{step.action==='event'?t("Créer un rendez-vous"):t("Essayer à l’écrit")} <ArrowRight size={15}/></button>}
   </div>{errorNotice}<div className="onboarding-tour-actions"><button className="btn" disabled={index===0} onClick={()=>go(index-1)}><ArrowLeft size={15}/> {t("Retour")}</button>{index===steps.length-1?<button className="btn primary" onClick={finish}>{t("C’est parti")} <Check size={16}/></button>:<button className="btn primary" onClick={()=>go(index+1)}>{t("Suivant")} <ArrowRight size={16}/></button>}</div>
   <p className="onboarding-tour-hint"><HelpCircle size={13}/>{highlightFound?t("Vous pouvez explorer la page pendant la visite."):t("Votre espace reste accessible à tout moment.")}</p>
  </section>}
 </>;
}
