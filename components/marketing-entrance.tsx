'use client';
import {useEffect} from 'react';

/** CSS starts at first paint. This controller lets navigation interrupt the entrance. */
export function MarketingEntrance(){
 useEffect(()=>{
  const page=document.querySelector<HTMLElement>('.mk-product-story');
  if(!page)return;
  const finish=()=>{page.dataset.entryState='complete';};
  const scroll=()=>{if(window.scrollY>24)finish();};
  const focus=(event:FocusEvent)=>{if((event.target as Element)?.closest('[data-entry],.mk-skip'))finish();};
  const restore=(event:PageTransitionEvent)=>{if(event.persisted)finish();};
  const paused=new MutationObserver(()=>{if(page.dataset.userMotion==='paused')finish();});
  paused.observe(page,{attributes:true,attributeFilter:['data-user-motion']});
  // Anchor links and restored positions should open directly at their destination.
  if(location.hash||window.scrollY>24||page.dataset.userMotion==='paused')finish();
  const end=window.setTimeout(finish,1550);
  window.addEventListener('scroll',scroll,{passive:true});
  window.addEventListener('pagehide',finish);
  window.addEventListener('pageshow',restore);
  page.addEventListener('focusin',focus);
  return()=>{clearTimeout(end);paused.disconnect();window.removeEventListener('scroll',scroll);window.removeEventListener('pagehide',finish);window.removeEventListener('pageshow',restore);page.removeEventListener('focusin',focus);};
 },[]);
 return null;
}
