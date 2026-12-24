'use client';

import {useCallback,useEffect,useRef,useState} from 'react';

const workspacePages=['today','calendar','tasks','professional','groups','documents','history','settings'] as const;
export type WorkspacePage=typeof workspacePages[number];

const calendarViews=['day','three-day','week','month'] as const;
export type CalendarViewPreference=typeof calendarViews[number];

const calendarViewKey='tymio-calendar-view';

function isWorkspacePage(value:string|null):value is WorkspacePage{
 return value!==null&&workspacePages.some(page=>page===value);
}

function pageFromLocation():WorkspacePage{
 const requested=new URLSearchParams(window.location.search).get('page');
 return requested===null?'today':isWorkspacePage(requested)?requested:'calendar';
}

function isCalendarView(value:string|null):value is CalendarViewPreference{
 return value!==null&&calendarViews.some(view=>view===value);
}

/** Keep workspace navigation addressable without reloading or losing other URL parameters. */
export function useWorkspaceNavigation(){
 const [{page,direction},setCurrentPage]=useState<{page:WorkspacePage;direction:number}>({page:'calendar',direction:0});
 const current=useRef<WorkspacePage>('calendar');
 const changePage=useCallback((next:WorkspacePage,resetScroll=true)=>{
  if(current.current===next)return;
  const direction=resetScroll?Math.sign(workspacePages.indexOf(next)-workspacePages.indexOf(current.current)):0;
  current.current=next;
  // Keep the real controls interactive while the keyed page animates in CSS.
  // Native snapshots can swallow the next pointer event during their capture.
  setCurrentPage({page:next,direction});
  if(resetScroll){
   document.querySelector('.workspace')?.scrollTo({top:0,behavior:'instant'});
   window.scrollTo({top:0,behavior:'instant'});
  }
 },[]);
 useEffect(()=>{
  changePage(pageFromLocation(),false);
  const sync=()=>changePage(pageFromLocation());
  window.addEventListener('popstate',sync);
  return()=>window.removeEventListener('popstate',sync);
 },[changePage]);

 const setPage=useCallback((next:string)=>{
  if(!isWorkspacePage(next))return;
  if(pageFromLocation()!==next){
   const url=new URL(window.location.href);
   url.searchParams.set('page',next);
   window.history.pushState(window.history.state,'',url.pathname+url.search+url.hash);
  }
  changePage(next);
 },[changePage]);

 return {page,setPage,direction};
}

/** A stable server render, then the saved view or a suitable initial mobile view. */
export function useCalendarViewPreference(){
 const [view,setCurrentView]=useState<CalendarViewPreference>('week');

 useEffect(()=>{
  let saved:string|null=null;
  try{saved=window.localStorage.getItem(calendarViewKey);}catch{/* Storage can be unavailable. */}
  setCurrentView(isCalendarView(saved)?saved:window.matchMedia('(max-width: 767px)').matches?'three-day':'week');
 },[]);

 const setView=useCallback((next:string)=>{
  if(!isCalendarView(next))return;
  setCurrentView(next);
  if(typeof window!=='undefined'){
   try{window.localStorage.setItem(calendarViewKey,next);}catch{/* The current choice still works without persistence. */}
  }
 },[]);

 return {view,setView};
}
