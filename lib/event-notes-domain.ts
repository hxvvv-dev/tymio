import {occurrences,type Item} from './tempo-types';
export function noteKey(item:Pick<Item,'id'|'start'>){return JSON.stringify([item.id,item.start]);}
export function endedAppointments(items:Item[],userId:string,now:number,windowMs=24*3600000){
 return occurrences(items.filter(i=>i.kind==='event'&&(!i.assigneeIds?.length||i.assigneeIds.includes(userId))),new Date(now-windowMs),new Date(now+1)).filter(i=>i.end&&Date.parse(i.end)<=now&&Date.parse(i.end)>now-windowMs).sort((a,b)=>Date.parse(b.end!)-Date.parse(a.end!));
}
export function noteOccurrence(items:Item[],id:string,start:string,now:number){
 const source=items.find(i=>i.id===id&&i.kind==='event');if(!source)return null;
 const time=Date.parse(start);if(!Number.isFinite(time)||time>now)return null;
 return occurrences([source],new Date(time),new Date(time+1)).find(i=>Date.parse(i.start!)===time&&i.end&&Date.parse(i.end)<=now)||null;
}
export function noteUrl(item:Pick<Item,'id'|'start'>){return '/?note='+encodeURIComponent(item.id)+'&occurrence='+encodeURIComponent(item.start!);}
