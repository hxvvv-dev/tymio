'use client';

import {useCallback,useEffect,useRef,useState} from 'react';
import type {OnboardingState,OnboardingStep} from '@/lib/onboarding';

type Action='start'|'progress'|'dismiss'|'complete'|'hide_checklist'|'show_checklist';
type Command={action:Action;step?:OnboardingStep};

/** A separate preference avoids stale settings forms overwriting tour progress. */
export function useOnboarding(track:'free'|'paid'){
 const [record,setRecord]=useState<OnboardingState|null>(null);
 const [error,setError]=useState('');
 const current=useRef(record);current.current=record;
 const alive=useRef(true),revision=useRef(0),queue=useRef(Promise.resolve());
 const failed=useRef<Command|null>(null);
 const read=useCallback(async()=>{
  const seq=++revision.current;
  try{
   const response=await fetch('/api/onboarding',{cache:'no-store'});
   if(!response.ok)throw new Error();
   const data=await response.json() as OnboardingState;
   if(alive.current&&seq===revision.current){setRecord(data);setError('');}
  }catch{if(alive.current&&seq===revision.current)setError('Votre progression est momentanément indisponible. Vous pouvez quand même consulter le guide.');}
 },[]);
 useEffect(()=>{alive.current=true;void read();return()=>{alive.current=false;revision.current++;};},[read]);
 const update=useCallback((action:Action,step?:OnboardingStep)=>{
  const command={action,step},seq=++revision.current;
  const previous=current.current??{track,status:'new',step:'welcome',checklistHidden:false};
  const next:OnboardingState={...previous,
   ...(step?{step}:{}),
   ...(action==='start'?{status:'started'}:action==='dismiss'?{status:previous.status==='completed'?'completed':'dismissed'}:action==='complete'?{status:'completed',step:'ready'}:{}),
   ...(action==='hide_checklist'?{checklistHidden:true}:action==='show_checklist'?{checklistHidden:false}:{})};
  current.current=next;setRecord(next);setError('');
  queue.current=queue.current.then(async()=>{
   if(!alive.current)return;
   try{
    const response=await fetch('/api/onboarding',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...command,expectedTrack:track}),keepalive:true});
    if(!response.ok)throw new Error();
    const data=await response.json() as OnboardingState;
    if(alive.current&&seq===revision.current){current.current=data;setRecord(data);failed.current=null;setError('');}
   }catch{if(alive.current&&seq===revision.current){failed.current=command;setError('La progression n’a pas pu être sauvegardée. Votre calendrier reste disponible.');}}
  });
 },[track]);
 const retry=useCallback(()=>{if(failed.current)update(failed.current.action,failed.current.step);else void read();},[read,update]);
 return {record,error,update,retry};
}
