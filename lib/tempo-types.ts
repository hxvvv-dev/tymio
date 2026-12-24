export const categories=[{id:'travail',name:'Travail',color:'#5273d8',bg:'#edf1ff'},{id:'personnel',name:'Personnel',color:'#b073c8',bg:'#f7effb'},{id:'famille',name:'Famille',color:'#dc9550',bg:'#fff5e8'},{id:'sante',name:'Santé',color:'#299d8e',bg:'#eaf8f4'},{id:'sport',name:'Sport',color:'#599866',bg:'#edf7ee'},{id:'loisirs',name:'Loisirs',color:'#d5758e',bg:'#fff0f4'}];
export type Item={id:string;calendarId:string;version:number;kind:'event'|'task';title:string;category:string;start:string|null;end:string|null;due:string|null;duration:number;priority:'low'|'normal'|'high';status:'todo'|'doing'|'done';location:string;notes:string;reminder:number;repeat:'none'|'daily'|'weekly'|'monthly';repeatUntil:string|null;timezone:string;flexible:boolean;participants:string[];assigneeIds?:string[];workType?:'work'|'client'|'meeting'|'travel'|'training'|'absence'|'internal';origin?:{actorId:string;actorName:string;groupName:string};exceptions?:string[];occurrence?:string};
export type Calendar={kind?:'personal'|'professional'|'group';id:string;name:string;color:string;shared:number;role:'owner'|'editor'|'reader';members:{user_id:string;name:string;role:string}[]};
export type Settings={name:string;timezone:string;autonomy:'assisted'|'personal';workStart:number;workEnd:number;voice:boolean;categories:typeof categories};
export type ProductAccess={business:boolean;plan:string;paid:boolean;pilot:boolean;calendar:boolean;sharedCalendars:boolean;tasks:boolean;professional:boolean;ai:boolean;mailDocuments:boolean;voiceNotes:boolean};
export type AppState={access?:ProductAccess;user:{id:string;name:string};settings:Settings;calendars:Calendar[];items:Item[];history:{id:string;label:string;at:string;undone:number}[];ai:boolean;local:boolean};
export const defaultSettings:Settings={name:'Mon espace',timezone:'Europe/Paris',autonomy:'assisted',workStart:9,workEnd:18,voice:false,categories};
export function localDate(d:Date){return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
export function localInput(d:Date){return `${localDate(d)}T${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;}
export function zonedParts(d:Date,tz:string){const p=new Intl.DateTimeFormat('en-CA',{timeZone:tz,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d);const get=(k:string)=>Number(p.find(x=>x.type===k)?.value);return {year:get('year'),month:get('month'),day:get('day'),hour:get('hour'),minute:get('minute')};}
export function zonedISO(input:string,tz:string){const [date,time='00:00']=input.split('T');const [y,m,d]=date.split('-').map(Number);const [h,min]=time.split(':').map(Number);const target=Date.UTC(y,m-1,d,h,min);let guess=target;for(let i=0;i<4;i++){const p=zonedParts(new Date(guess),tz);const diff=target-Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute);if(!diff)break;guess+=diff;}const p=zonedParts(new Date(guess),tz);if(p.year!==y||p.month!==m||p.day!==d||p.hour!==h||p.minute!==min)throw new Error('Cet horaire n’existe pas dans ce fuseau lors du changement d’heure.');return new Date(guess).toISOString();}
export function zonedInput(iso:string,tz:string){const p=zonedParts(new Date(iso),tz);return `${p.year}-${String(p.month).padStart(2,'0')}-${String(p.day).padStart(2,'0')}T${String(p.hour).padStart(2,'0')}:${String(p.minute).padStart(2,'0')}`;}
export function occurrences(items:Item[],from:Date,to:Date):Item[]{
 const out:Item[]=[];
 for(const item of items){
  if(!item.start||!item.end)continue;
  const originInstant=new Date(item.start),duration=new Date(item.end).getTime()-originInstant.getTime();
  if(item.repeat==='none'){if(originInstant<to&&new Date(item.end)>from)out.push(item);continue;}
  const origin=zonedInput(item.start,item.timezone),originDate=origin.slice(0,10),time=origin.slice(11),anchorDay=Number(originDate.slice(8));
  const base=new Date(originDate+'T12:00:00Z');
  const fromLocal=new Date(zonedInput(new Date(from.getTime()-duration).toISOString(),item.timezone).slice(0,10)+'T12:00:00Z');
  const distance=item.repeat==='monthly'?(fromLocal.getUTCFullYear()-base.getUTCFullYear())*12+fromLocal.getUTCMonth()-base.getUTCMonth():Math.floor((fromLocal.getTime()-base.getTime())/86400000)/(item.repeat==='weekly'?7:1);
  for(let n=Math.max(0,Math.floor(distance)-1),count=0;count<36600;n++,count++){
   const cursor=new Date(base);
   if(item.repeat==='monthly'){cursor.setUTCDate(1);cursor.setUTCMonth(cursor.getUTCMonth()+n);const last=new Date(Date.UTC(cursor.getUTCFullYear(),cursor.getUTCMonth()+1,0)).getUTCDate();cursor.setUTCDate(Math.min(anchorDay,last));}
   else cursor.setUTCDate(cursor.getUTCDate()+n*(item.repeat==='weekly'?7:1));
   const date=cursor.toISOString().slice(0,10);
   if(item.repeatUntil&&date>item.repeatUntil)break;
   let start:string;
   try{start=zonedISO(date+'T'+time,item.timezone);}catch{continue;}
   const dt=new Date(start);
   if(dt>=to)break;
   if(dt.getTime()+duration>from.getTime()&&!item.exceptions?.includes(start))out.push({...item,start,end:new Date(dt.getTime()+duration).toISOString(),occurrence:start});
  }
 }
 return out.sort((a,b)=>a.start!.localeCompare(b.start!));
}
export function conflicts(item:Item,all:Item[]){
 if(!item.start||!item.end)return [];
 const from=new Date(item.start),to=item.repeat==='none'||item.occurrence?new Date(item.end):new Date(from.getTime()+366*86400000);
 const candidates=item.repeat==='none'||item.occurrence?[item]:occurrences([item],from,to);
 const others=occurrences(all.filter(x=>x.id!==item.id&&x.status!=='done'),from,to);
 return others.filter(other=>candidates.some(candidate=>new Date(candidate.start!).getTime()<new Date(other.end!).getTime()&&new Date(candidate.end!).getTime()>new Date(other.start!).getTime()));
}
export function findSlots(items:Item[],duration:number,from:Date,days:number,settings:Settings){const result:string[]=[];const busy=occurrences(items.filter(i=>i.status!=='done'),from,new Date(from.getTime()+(days+1)*86400000));const today=zonedInput(from.toISOString(),settings.timezone).slice(0,10);for(let d=0;d<days&&result.length<5;d++){const day=new Date(today+'T12:00:00Z');day.setUTCDate(day.getUTCDate()+d);if([0,6].includes(day.getUTCDay()))continue;const date=day.toISOString().slice(0,10);for(let minute=settings.workStart*60;minute+duration<=settings.workEnd*60;minute+=15){const start=zonedISO(`${date}T${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`,settings.timezone),s=new Date(start).getTime(),e=s+duration*60000;if(s<from.getTime()||busy.some(b=>new Date(b.start!).getTime()<e&&new Date(b.end!).getTime()>s))continue;result.push(start);break;}}return result;}
