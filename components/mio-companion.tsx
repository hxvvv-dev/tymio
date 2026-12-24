'use client';

import {useEffect,useRef,useState} from 'react';
import {MioAvatar} from './mio-avatar';

/** Decorative companion: it never opens the assistant or requests a microphone. */
export function MioCompanion({className='',label}:{className?:string;label?:string}) {
 const companion=useRef<HTMLSpanElement>(null);
 const [state,setState]=useState<'idle'|'hover'>('idle');

 useEffect(()=>{
  const element=companion.current;
  if(!element)return;
  const surface=element.closest<HTMLElement>('.mk-welcome-scene,.mio-hero,.workspace-mio,.mk-invite-world')??element;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  let visible=!('IntersectionObserver' in window),awake=false,frame=0,greeting=0;
  let x=0,y=0,lean=0,currentState:'idle'|'hover'='idle';
  let touch:{id:number;x:number;y:number}|null=null;
  const setExpression=(next:'idle'|'hover')=>{
   if(currentState===next)return;
   currentState=next;setState(next);
  };
  const paint=()=>{
   frame=0;
   element.style.setProperty('--mio-look-x',`${x.toFixed(2)}px`);
   element.style.setProperty('--mio-look-y',`${y.toFixed(2)}px`);
   element.style.setProperty('--mio-lean',`${lean.toFixed(2)}deg`);
  };
  const reset=()=>{
   window.clearTimeout(greeting);greeting=0;touch=null;
   cancelAnimationFrame(frame);frame=0;
   x=0;y=0;lean=0;paint();setExpression('idle');
  };
  const refresh=()=>{
   awake=visible&&!document.hidden&&!reduced.matches&&!element.closest('[data-user-motion="paused"]');
   element.dataset.awake=String(awake);
   if(!awake)reset();
  };
  const follow=(event:PointerEvent)=>{
   if(event.pointerType==='touch'){
    // A swipe cancels the greeting and remains a normal page scroll.
    if(touch?.id===event.pointerId&&Math.hypot(event.clientX-touch.x,event.clientY-touch.y)>10)reset();
    return;
   }
   if(!awake)return;
   const box=surface.getBoundingClientRect();
   if(!box.width||!box.height)return;
   const horizontal=Math.max(-1,Math.min(1,(event.clientX-box.left)/box.width*2-1));
   const vertical=Math.max(-1,Math.min(1,(event.clientY-box.top)/box.height*2-1));
   x=horizontal*2.2;y=vertical*1.6;lean=horizontal*2.2;
   setExpression('hover');
   if(!frame)frame=requestAnimationFrame(paint);
  };
  const leave=(event:PointerEvent)=>{
   // Touch browsers emit pointerleave on release; let a tap finish its greeting.
   if(event.pointerType==='touch'&&greeting)return;
   reset();
  };
  const greet=(event:PointerEvent)=>{
   if(!awake||event.pointerType!=='touch')return;
   reset();touch={id:event.pointerId,x:event.clientX,y:event.clientY};
   x=0;y=-.8;lean=-1.5;setExpression('hover');
   frame=requestAnimationFrame(paint);
   greeting=window.setTimeout(reset,650);
  };
  const release=(event:PointerEvent)=>{
   if(touch?.id===event.pointerId)touch=null;
  };

  const viewport='IntersectionObserver' in window?new IntersectionObserver(entries=>{
   const entry=entries.find(item=>item.target===element);
   if(!entry)return;
   visible=entry.isIntersecting&&entry.intersectionRatio>=.05;refresh();
  },{threshold:[0,.05]}):null;
  viewport?.observe(element);
  // A page may receive its motion setting after this component has mounted.
  const settings=new MutationObserver(refresh);
  for(let parent=element.parentElement;parent;parent=parent.parentElement)
   settings.observe(parent,{attributes:true,attributeFilter:['data-user-motion']});
  surface.addEventListener('pointerenter',follow,{passive:true});
  surface.addEventListener('pointermove',follow,{passive:true});
  surface.addEventListener('pointerleave',leave,{passive:true});
  surface.addEventListener('pointercancel',reset,{passive:true});
  element.addEventListener('pointerdown',greet,{passive:true});
  element.addEventListener('pointerup',release,{passive:true});
  reduced.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  window.addEventListener('blur',reset);
  refresh();

  return()=>{
   cancelAnimationFrame(frame);window.clearTimeout(greeting);
   viewport?.disconnect();settings.disconnect();
   surface.removeEventListener('pointerenter',follow);
   surface.removeEventListener('pointermove',follow);
   surface.removeEventListener('pointerleave',leave);
   surface.removeEventListener('pointercancel',reset);
   element.removeEventListener('pointerdown',greet);
   element.removeEventListener('pointerup',release);
   reduced.removeEventListener('change',refresh);
   document.removeEventListener('visibilitychange',refresh);
   window.removeEventListener('blur',reset);
  };
 },[]);

 return <span ref={companion} className={`mio-companion${className?` ${className}`:''}`} data-awake="false" role={label?'img':undefined} aria-label={label||undefined} aria-hidden={label?undefined:true}><MioAvatar state={state}/></span>;
}
