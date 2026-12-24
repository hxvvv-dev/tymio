'use client';

import {useCallback} from 'react';

// Only the decorative marker moves. The real controls keep their focus and hit area.
export function useMotionTrack(active:string, selector:string, axis:'side'|'under'|'date') {
  return useCallback((track:HTMLElement|null)=>{
    if(!track)return;
    const target=active ? track.querySelector<HTMLElement>(selector) : null;
    if(!target){delete track.dataset.tracking;return;}
    const place=()=>{
      const box=track.getBoundingClientRect();
      const item=target.getBoundingClientRect();
      if(!item.width||!item.height){delete track.dataset.tracking;return;}
      const x=item.left-box.left+track.scrollLeft-track.clientLeft;
      const y=item.top-box.top+track.scrollTop-track.clientTop;
      const side=axis==='side' && item.width>item.height;
      if(axis==='date')track.style.setProperty('--track-size',Math.min(item.width,item.height)+'px');
      track.style.setProperty('--track-x',Math.round(x+(side?1:item.width/2))+'px');
      track.style.setProperty('--track-y',Math.round(y+(axis==='under'||(axis==='side'&&!side)?item.height-3:item.height/2))+'px');
      track.dataset.tracking=side?'side':axis==='date'?'date':'under';
    };
    place();
    if(typeof ResizeObserver==='undefined')return;
    const observer=new ResizeObserver(place);
    observer.observe(track);
    observer.observe(target);
    return ()=>observer.disconnect();
  },[active,selector,axis]);
}
