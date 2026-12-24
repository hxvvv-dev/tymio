'use client';
import {useI18n} from '@/components/language-provider';
import {MioCompanion} from '@/components/mio-companion';
import {useCallback,useEffect,useRef,useState} from 'react';
import {CalendarDays,Sunrise,Sun,Moon,Clock3} from 'lucide-react';
import {DiscoverLandscape} from './discover-landscape';

/** Decorative motion follows scroll; content and navigation never depend on it. */
export function MarketingMotion(){
 useEffect(()=>{
  const page=document.querySelector<HTMLElement>('.marketing-page');
  if(!page)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const titles=[...page.querySelectorAll<HTMLElement>('[data-scroll-title]')];
  const reveals=[...page.querySelectorAll<HTMLElement>('[data-reveal]')];
  const drifts=[...page.querySelectorAll<HTMLElement>('[data-drift]')];
  const surfaces=[...page.querySelectorAll<HTMLElement>('.mk-outcome,.mk-mio-example')];
  const fine=window.matchMedia('(hover: hover) and (pointer: fine)');
  const clamp=(value:number)=>Math.max(0,Math.min(1,value));
  // Layout coordinates ignore our visual transforms: no feedback or jumping.
  const top=(element:HTMLElement)=>{let y=0;for(let node:HTMLElement|null=element;node;node=node.offsetParent as HTMLElement|null)y+=node.offsetTop;return y;};
  let frame=0,dirty=true,scrollRange=1;
  const tracked=[...new Set([...titles,...reveals,...drifts])];
  const positions=new Map<HTMLElement,{top:number;height:number}>();
  const update=()=>{
   frame=0;
   const stopped=reduced.matches;
   const mode=stopped?'paused':'running';
   if(page.dataset.userMotion!==mode)page.dataset.userMotion=mode;
   page.dataset.scrollMotion='ready';
   // Read the layout together, before writing animation styles. In particular,
   // drift must not measure its own transform on the next scroll frame.
   if(dirty){tracked.forEach(e=>positions.set(e,{top:top(e),height:e.offsetHeight}));scrollRange=Math.max(1,document.documentElement.scrollHeight-window.innerHeight);dirty=false;}
   const height=window.innerHeight,scroll=window.scrollY;
   page.style.setProperty('--page-progress',String(clamp(scroll/scrollRange)));
   titles.forEach(element=>{
    const position=positions.get(element);
    const center=(position?.top??0)+(position?.height??0)/2-scroll;
    const presence=clamp(1-Math.abs(center-height*.48)/(height*.65));
    const amplitude=window.innerWidth<600?0:.025;
    element.style.setProperty('--title-presence',String(stopped?0:presence));
    element.style.setProperty('--title-scale',String(stopped?1:1-amplitude*.6+presence*amplitude));
    element.style.setProperty('--title-lift',stopped?'0px':`${(1-presence)*5}px`);
   });
   reveals.forEach(element=>{
    // Once revealed, a block stays in place when scrolling back up.
    const progress=clamp((height*.96-((positions.get(element)?.top??0)-scroll))/(height*.30));
    const reached=stopped?1:Math.max(Number(element.dataset.revealProgress||0),progress);
    element.dataset.revealProgress=String(reached);
    element.style.setProperty('--reveal-progress',String(stopped?1:reached));
   });
   drifts.forEach(element=>{
    const position=positions.get(element);
    const center=(position?.top??0)+(position?.height??0)/2-scroll;
    const progress=Math.max(-1,Math.min(1,(height/2-center)/height));
    element.style.setProperty('--drift',stopped?'0px':`${progress*12}px`);
   });
  };
  const schedule=()=>{if(!frame&&!document.hidden)frame=requestAnimationFrame(update);};
  // A restrained light follows the pointer; interactive app controls never tilt.
  let lightFrame=0,lightTarget:HTMLElement|null=null,lightX=50,lightY=30;
  const paintLight=()=>{
   lightFrame=0;
   if(!lightTarget||reduced.matches)return;
   lightTarget.style.setProperty('--light-x',`${lightX}%`);
   lightTarget.style.setProperty('--light-y',`${lightY}%`);
  };
  const moveLight=(event:PointerEvent)=>{
   if(reduced.matches||!fine.matches||event.pointerType==='touch')return;
   const target=event.currentTarget as HTMLElement,box=target.getBoundingClientRect();
   lightTarget=target;lightX=(event.clientX-box.left)/box.width*100;lightY=(event.clientY-box.top)/box.height*100;
   if(!lightFrame)lightFrame=requestAnimationFrame(paintLight);
  };
  const resetLight=(event:PointerEvent)=>{
   const target=event.currentTarget as HTMLElement;
   if(lightTarget===target){cancelAnimationFrame(lightFrame);lightFrame=0;lightTarget=null;}
   target.style.removeProperty('--light-x');target.style.removeProperty('--light-y');
  };
  surfaces.forEach(element=>{element.addEventListener('pointermove',moveLight,{passive:true});element.addEventListener('pointerleave',resetLight);});
  const measure=()=>{dirty=true;schedule();};
  const resize=new ResizeObserver(measure);resize.observe(page);tracked.forEach(e=>resize.observe(e));
  update();window.addEventListener('scroll',schedule,{passive:true});window.addEventListener('resize',measure);reduced.addEventListener('change',schedule);document.addEventListener('visibilitychange',schedule);
  return()=>{cancelAnimationFrame(frame);cancelAnimationFrame(lightFrame);surfaces.forEach(element=>{element.removeEventListener('pointermove',moveLight);element.removeEventListener('pointerleave',resetLight);element.style.removeProperty('--light-x');element.style.removeProperty('--light-y');});resize.disconnect();window.removeEventListener('scroll',schedule);window.removeEventListener('resize',measure);reduced.removeEventListener('change',schedule);document.removeEventListener('visibilitychange',schedule);delete page.dataset.userMotion;delete page.dataset.scrollMotion;};
 },[]);
 return null;
}

export function MioWelcome(){
  const {t} = useI18n();
 const scene=useRef<HTMLDivElement>(null);
 const [{moment,manual},setSelection]=useState({moment:0,manual:false});
 const chooseMoment=useCallback((moment:number)=>{
  const lake=scene.current?.querySelector<HTMLElement>('.journey-lake');
  lake?.removeAttribute('data-scrubbing');
  lake?.style.removeProperty('--day');
  setSelection({moment,manual:true});
 },[]);
 const moments=[
  {icon:Sunrise,time:'09:00',end:'10:00',title:t('Point équipe'),note:t('Votre premier rendez-vous du jour.', 'Your first meeting of the day.')},
  {icon:Sun,time:'12:30',end:'13:30',title:t('Déjeuner ensemble'),note:t('Une heure pour déjeuner avec Léa.', 'An hour for lunch with Léa.')},
  {icon:Moon,time:'17:30',end:'18:00',title:t('Un moment pour moi'),note:t('Mio vous propose 30 minutes de pause.', 'Mio suggests a 30-minute break.')}
 ];
 const selected=moments[moment];
 useEffect(()=>{
  const element=scene.current,page=element?.closest<HTMLElement>('.marketing-page');
  const track=element?.closest<HTMLElement>('.journey-track');
  const hero=element?.closest<HTMLElement>('.mk-color-hero');
  const lake=element?.querySelector<HTMLElement>('.journey-lake');
  if(!element||!page||!track||!hero||!lake)return;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)'),fine=matchMedia('(hover: hover) and (pointer: fine)');
  let frame=0,x=0,y=0;
  const enabled=()=>!reduced.matches&&page.dataset.userMotion!=='paused'&&!document.hidden;
  let dirty=true,start=0,pinStart=0,end=1,lastScroll=-1,lastDay=-1,lastSlot=0;
  const paint=()=>{
   frame=0;
   const scroll=window.scrollY;
   if(enabled() && (dirty || scroll!==lastScroll)){
    if(dirty){
     // Measure the unpinned track, never the moving top of the sticky hero.
     const top=track.getBoundingClientRect().top+scroll;
     const lakeOffset=lake.offsetParent===element?element.offsetTop:0;
     const pin=Math.max(-lakeOffset,Math.min(8,window.innerHeight-hero.offsetHeight-8));
     pinStart=top+parseFloat(getComputedStyle(hero).marginTop)-pin;
     end=top+track.offsetHeight-hero.offsetHeight-pin;
     // Begin as the lake comes into view, before the hero sticks.
     start=Math.max(0,pinStart-140);
     hero.style.setProperty('--journey-pin',pin+'px');
     dirty=false;
    }
    const day=Math.max(0,Math.min(1,(scroll-start)/Math.max(1,end-start)));
    if(day!==lastDay){
     const manual=lastDay>=0 && !lake.hasAttribute('data-scrubbing');
     if(lastDay<0 || manual)lake.dataset.scrubbing='';
     lake.style.setProperty('--day',String(day));
     const slot=Math.round(day*2);
     if(slot!==lastSlot || manual){
      setSelection({moment:slot,manual:false});
      lastSlot=slot;
     }
     lastDay=day;
    }
    lastScroll=scroll;
   }
   element.style.setProperty('--pointer-x',String(x));
   element.style.setProperty('--pointer-y',String(y));
  };
  const schedule=()=>{if(!frame)frame=requestAnimationFrame(paint);};
  const reset=()=>{x=0;y=0;schedule();};
  const move=(event:PointerEvent)=>{
   if(!enabled()||!fine.matches||event.pointerType==='touch')return;
   const box=element.getBoundingClientRect();
   x=Math.max(-1,Math.min(1,((event.clientX-box.left)/box.width-.5)*2));
   y=Math.max(-1,Math.min(1,((event.clientY-box.top)/box.height-.5)*2));
   schedule();
  };
  const key=(event:KeyboardEvent)=>{
   if(event.key==='Escape'){reset();return;}
   if(!['ArrowLeft','ArrowRight','Home','End'].includes(event.key))return;
   const buttons=Array.from(element.querySelectorAll('button'));
   const current=buttons.indexOf(event.target as HTMLButtonElement);
   if(current<0)return;
   event.preventDefault();
   const next=event.key==='Home'?0:event.key==='End'?buttons.length-1:
     (current+(event.key==='ArrowRight'?1:-1)+buttons.length)%buttons.length;
   chooseMoment(next);
   buttons[next].focus({preventScroll:true});
  };
  const measure=()=>{dirty=true;schedule();};
  const scrollScene=()=>{
   if(!enabled() || (lastDay===1 && window.scrollY>=end) || (lastDay===0 && window.scrollY<=start))return;
   schedule();
  };
  const resize=new ResizeObserver(measure);
  resize.observe(track);
  resize.observe(hero);
  window.addEventListener('scroll',scrollScene,{passive:true});
  window.addEventListener('resize',measure);
  const settings=()=>{dirty=true;reset();};
  const observer=new MutationObserver(()=>{
   if(page.dataset.userMotion==='paused'){
    const consumed=Math.max(0,Math.min(window.scrollY,end)-pinStart);
    track.style.setProperty('--journey-consumed',consumed+'px');
   }
   settings();
  });
  observer.observe(page,{attributes:true,attributeFilter:['data-user-motion']});
  element.addEventListener('pointermove',move,{passive:true});element.addEventListener('pointerleave',reset);element.addEventListener('pointercancel',reset);element.addEventListener('keydown',key);element.addEventListener('blur',reset);
  reduced.addEventListener('change',settings);fine.addEventListener('change',settings);document.addEventListener('visibilitychange',settings);settings();
  return()=>{
   window.removeEventListener('scroll',scrollScene);
   window.removeEventListener('resize',measure);
   resize.disconnect();
   cancelAnimationFrame(frame);observer.disconnect();element.removeEventListener('pointermove',move);element.removeEventListener('pointerleave',reset);element.removeEventListener('pointercancel',reset);element.removeEventListener('keydown',key);element.removeEventListener('blur',reset);reduced.removeEventListener('change',settings);fine.removeEventListener('change',settings);document.removeEventListener('visibilitychange',settings);};
 },[chooseMoment]);
 return <div ref={scene} className="mk-welcome-scene journey" data-moment={moment}>
   <DiscoverLandscape/>
   <div className="journey-planner" data-entry="scene">
     <header><CalendarDays size={17} aria-hidden/>{t('Mercredi 14')}
       <small>{t('Journée de démo','Demo day')}</small>
     </header>
     <div className="journey-hours" role="group" aria-label={t('Explorer les moments de la journée','Explore the day')}>
       {moments.map(({time,icon:Icon},i)=><button type="button" key={time}
         aria-pressed={i===moment} onClick={()=>chooseMoment(i)}><Icon size={16} aria-hidden/>{time}</button>)}
     </div>
     <div aria-live={manual?"polite":"off"} aria-atomic="true">
       <div className="journey-appointment">
         <MioCompanion label="Mio"/>
         <div key={moment}><small><Clock3 size={13} aria-hidden/>{selected.time} – {selected.end}</small>
           <strong>{selected.title}</strong><p>{selected.note}</p>
         </div>
       </div>
     </div>
   </div>
 </div>;
}
