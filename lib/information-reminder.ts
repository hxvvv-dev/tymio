import {occurrences,zonedISO,zonedInput,type Calendar,type Item} from './tempo-types';

export const selectedInformationLimit=5000;
/** Extract only explicit dates with a year. Text never provides instructions or permissions. */
export function informationDates(text:string){
 const dates=new Set<string>();
 for(const match of text.slice(0,selectedInformationLimit).matchAll(/\b(?:(\d{4})-(\d{2})-(\d{2})|(\d{1,2})\/(\d{1,2})\/(\d{4}))\b/g)){
  const year=Number(match[1]||match[6]),month=Number(match[2]||match[5]),day=Number(match[3]||match[4]);
  const date=new Date(Date.UTC(year,month-1,day));
  if(year>=2000&&year<=2100&&date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day)dates.add(`${year}-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}`);
 }
 return [...dates].sort();
}
export function privateReminderDraft(input:{title:string;text:string;date:string;time:string;duration:number;calendarId:string;timezone:string;locale?:'fr'|'en'},calendars:Calendar[],id=crypto.randomUUID()):Item{
 const calendar=calendars.find(c=>c.id===input.calendarId&&c.role==='owner'&&!c.shared&&c.kind!=='professional');
 if(!calendar)throw new Error('Choisissez votre calendrier personnel privé.');
 if(!input.text.trim()||input.text.length>selectedInformationLimit)throw new Error('Collez un texte de 1 à 5 000 caractères.');
 if(!input.title.trim()||input.title.length>180)throw new Error('Donnez un titre de moins de 180 caractères.');
 if(!informationDates(input.date).includes(input.date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(input.time))throw new Error('Indiquez une date complète et une heure.');
 if(!Number.isInteger(input.duration)||input.duration<5||input.duration>240)throw new Error('Choisissez une durée entre 5 et 240 minutes.');
 const local=input.date+'T'+input.time,start=zonedISO(local,input.timezone);
 if(zonedInput(start,input.timezone).slice(0,16)!==local)throw new Error('Cette heure n’existe pas dans ce fuseau. Choisissez une autre heure.');
 return {id,calendarId:calendar.id,version:0,kind:'event',title:input.title.trim(),category:'personnel',start,end:new Date(Date.parse(start)+input.duration*60000).toISOString(),due:null,duration:input.duration,priority:'normal',status:'todo',location:'',notes:(input.locale==='en'?'Source you selected\n':'Source sélectionnée par vous :\n')+input.text.trim(),reminder:15,repeat:'none',repeatUntil:null,timezone:input.timezone,flexible:false,participants:[],assigneeIds:[]};
}
export function reminderUrl(item:Pick<Item,'id'|'start'>){return '/?event='+encodeURIComponent(item.id)+(item.start?'&eventStart='+encodeURIComponent(item.start):'');}
/** Resolve only within already authorized state, including an exact recurring occurrence. */
export function resolveReminderEvent(items:Item[],id:string,start:string|null){
 const item=items.find(i=>i.id===id);if(!item)return null;
 if(item.repeat==='none')return item;
 if(!start||!Number.isFinite(Date.parse(start)))return null;
 const at=Date.parse(start);return occurrences([item],new Date(at),new Date(at+1)).find(i=>i.start===start)||null;
}
