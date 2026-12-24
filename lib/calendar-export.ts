import {type Item,zonedInput,zonedISO} from './tempo-types';
const escape=(value:string)=>value.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/;/g,'\\;').replace(/,/g,'\\,');
const utc=(iso:string)=>new Date(iso).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'');
const local=(iso:string,tz:string)=>zonedInput(iso,tz).replace(/[-:]/g,'')+'00';
function fold(line:string){const encoder=new TextEncoder();let part='',result='';for(const char of line){if(encoder.encode(part+char).length>74){result+=part+'\r\n';part=' ';}part+=char;}return result+part;}
export function exportCalendar(items:Item[],now=new Date()){
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Tymio//Calendrier FR//FR','CALSCALE:GREGORIAN'];
 for(const i of items.filter(i=>i.start&&i.end)){
  lines.push('BEGIN:VEVENT','UID:'+escape(i.id)+'@tempo','DTSTAMP:'+utc(now.toISOString()),'DTSTART;TZID='+i.timezone+':'+local(i.start!,i.timezone),'DTEND;TZID='+i.timezone+':'+local(i.end!,i.timezone),'SUMMARY:'+escape(i.title),'DESCRIPTION:'+escape(i.notes),'LOCATION:'+escape(i.location));
  if(i.repeat!=='none'){
   let rule='RRULE:FREQ='+({daily:'DAILY',weekly:'WEEKLY',monthly:'MONTHLY'})[i.repeat];
   if(i.repeat==='monthly')rule+=';BYMONTHDAY='+Number(zonedInput(i.start!,i.timezone).slice(8,10))+',-1;BYSETPOS=1';
   if(i.repeatUntil)rule+=';UNTIL='+utc(zonedISO(i.repeatUntil+'T23:59',i.timezone));
   lines.push(rule);
   if(i.exceptions?.length)lines.push('EXDATE;TZID='+i.timezone+':'+i.exceptions.map(s=>local(s,i.timezone)).join(','));
  }
  if(i.reminder>=0)lines.push('BEGIN:VALARM','ACTION:DISPLAY','DESCRIPTION:'+escape(i.title),'TRIGGER:-PT'+i.reminder+'M','END:VALARM');
  lines.push('END:VEVENT');
 }
 lines.push('END:VCALENDAR');return lines.map(fold).join('\r\n')+'\r\n';
}
