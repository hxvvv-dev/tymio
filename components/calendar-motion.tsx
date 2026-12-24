'use client';

import {useLayoutEffect,useRef,type ReactNode} from 'react';

type Slot={
  node:HTMLElement; x:number; y:number; width:number; height:number;
  version:string; color:string;
};

function snapshot(grid:HTMLElement){
  const slots=new Map<string,Slot>();
  const counts=new Map<string,number>();
  for(const node of grid.querySelectorAll<HTMLElement>('[data-motion-item]')){
    // A multi-day occurrence can occupy several different columns.
    const id=node.dataset.motionItem!;
    const index=counts.get(id)??0;
    counts.set(id,index+1);
    let x=0,y=0;
    for(let parent:HTMLElement|null=node;parent&&parent!==grid;parent=parent.offsetParent as HTMLElement|null){
      x+=parent.offsetLeft;
      y+=parent.offsetTop;
    }
    slots.set(id+':'+index,{node,x,y,width:node.offsetWidth,height:node.offsetHeight,
      version:node.dataset.motionVersion!,color:node.style.getPropertyValue('--event-color')});
  }
  return slots;
}

// A fresh period gets a single CSS entrance. Within that period FLIP is limited
// to changed items and their neighbours, independent of scrolling and polling.
export function CalendarBoard({children,view,revision}:{children:ReactNode;view:string;revision:string}){
  const board=useRef<HTMLDivElement>(null);
  const previous=useRef<Map<string,Slot>|null>(null);
  const gridWidth=useRef(0);
  const running=useRef(new Set<Animation>());

  useLayoutEffect(()=>{
    const reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const animations=running.current;
    const cancel=()=>{
      previous.current=null;
      for(const animation of animations)animation.cancel();
      animations.clear();
    };
    reduced.addEventListener('change',cancel);
    return ()=>{reduced.removeEventListener('change',cancel);cancel();};
  },[]);

  useLayoutEffect(()=>{
    const root=board.current;
    const grid=root?.querySelector<HTMLElement>('.week-body,.month-grid');
    if(!grid||!root||!grid.animate||root.closest('[data-user-motion=paused]')||
       matchMedia('(prefers-reduced-motion: reduce)').matches){
      previous.current=null;
      return;
    }
    const width=grid.clientWidth;
    const before=width===gridWidth.current?previous.current:null;
    gridWidth.current=width;
    const after=snapshot(grid);
    previous.current=after;
    if(!before)return;
    const tokens=getComputedStyle(root);
    const easing=tokens.getPropertyValue('--ui-ease').trim()||'ease-out';
    const duration=parseFloat(tokens.getPropertyValue('--ui-layout'));
    const exit=parseFloat(tokens.getPropertyValue('--ui-exit'));
    const confirm=parseFloat(tokens.getPropertyValue('--ui-confirm'));
    let budget=12;
    function play(node:HTMLElement,frames:Keyframe[],ms:number,remove=false){
      if(!Number.isFinite(ms)){if(remove)node.remove();return;}
      const animation=node.animate(frames,{duration:ms,easing});
      running.current.add(animation);
      const release=()=>{running.current.delete(animation);if(remove)node.remove();};
      animation.oncancel=release;
      animation.onfinish=release;
    }
    for(const [key,slot] of after){
      if(!budget)break;
      const old=before.get(key);
      const {node,width,height}=slot;
      if(!width||!height)continue;
      if(!old){
        play(node,[{opacity:.35,transform:'translateY(4px) scale(.98)'},{transform:'none'}],duration);
      }else if(old.x!==slot.x||old.y!==slot.y||old.width!==width||old.height!==height){
        const dx=old.x-slot.x,dy=old.y-slot.y;
        const sx=Math.max(.85,Math.min(1.15,old.width/width));
        const sy=Math.max(.85,Math.min(1.15,old.height/height));
        play(node,[{transformOrigin:'top left',transform:`translate(${dx}px,${dy}px) scale(${sx},${sy})`},
          {transformOrigin:'top left',transform:'none'}],duration);
      }else if(old.version!==slot.version||old.color!==slot.color){
        play(node,[{transform:'scale(.985)',opacity:.6},{transform:'scale(1.008)',offset:.38},{transform:'none'}],confirm);
      }else continue;
      budget--;
    }
    for(const [key,old] of before){
      if(!budget)break;
      if(after.has(key)||!old.width||!old.height)continue;
      // Leave only a fading swatch. Never clone a button, label or event data.
      const trace=document.createElement('span');
      trace.className='calendar-departure';
      trace.ariaHidden='true';
      Object.assign(trace.style,{left:old.x+'px',top:old.y+'px',width:old.width+'px',height:old.height+'px',backgroundColor:old.color});
      grid.appendChild(trace);
      play(trace,[{opacity:.26,transform:'scale(1)'},{opacity:0,transform:'scale(.94)'}],exit,true);
      budget--;
    }
  },[revision]);

  return <div ref={board} className="calendar-board calendar-motion-board" data-view={view}>{children}</div>;
}
