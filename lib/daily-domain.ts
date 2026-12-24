import {occurrences,zonedISO,zonedInput,type Item} from './tempo-types';
import type {MailDocument} from './mail-domain';
export type DailyEntry={id:string;source_kind:'event'|'task'|'document'|'manual';source_id:string;source_key:string;title:string;day:string;done:number;rank:number;time:string|null;version:number;edited:number;priority:string};
export function nextDay(day:string){const d=new Date(day+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);}
export function dailySources(items:Item[],docs:MailDocument[],day:string,timezone:string):Omit<DailyEntry,'id'|'version'|'edited'>[]{
 const from=new Date(zonedISO(day+'T00:00',timezone)),to=new Date(zonedISO(nextDay(day)+'T00:00',timezone));
 const scheduled=occurrences(items.filter(i=>i.status!=='done'),from,to);
 const list:Omit<DailyEntry,'id'|'version'|'edited'>[]=[];
 for(const item of scheduled)list.push({source_kind:item.kind,source_id:item.id,source_key:item.kind+':'+item.id+':'+(item.occurrence||''),title:item.title,day,done:0,rank:item.priority==='high'?10:30,time:item.start,priority:item.priority});
 for(const item of items){if(item.kind!=='task'||item.status==='done'||scheduled.some(x=>x.id===item.id)||item.start&&zonedInput(item.start,timezone).slice(0,10)>day||item.due&&item.due>day)continue;list.push({source_kind:'task',source_id:item.id,source_key:'task:'+item.id+':',title:item.title,day,done:0,rank:item.due&&item.due<day?0:item.priority==='high'?10:40,time:null,priority:item.priority});}
 for(const doc of docs){if(doc.done||!doc.action||!(doc.due&&doc.due<=day||zonedInput(doc.received,timezone).slice(0,10)===day))continue;list.push({source_kind:'document',source_id:doc.id,source_key:'document:'+doc.id,title:doc.subject,day,done:0,rank:doc.due&&doc.due<=day?5:50,time:null,priority:doc.due&&doc.due<=day?'high':'normal'});}
 return list.sort((a,b)=>a.rank-b.rank||(a.time||'z').localeCompare(b.time||'z')||a.title.localeCompare(b.title,'fr'));
}
