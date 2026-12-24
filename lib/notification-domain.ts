import {occurrences,zonedISO,type Item} from './tempo-types';
// Only known browser push services may receive a server-side request. Reject credentials,
// arbitrary hosts, ports, and redirects to prevent subscription-based SSRF.
export function allowedPushEndpoint(endpoint:string){try{const u=new URL(endpoint);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(
 u.hostname==='fcm.googleapis.com'||u.hostname==='updates.push.services.mozilla.com'||u.hostname==='web.push.apple.com'||u.hostname.endsWith('.notify.windows.com'));
}catch{return false;}}
export function dueReminders(items:Item[],now:number){
 const eligible=items.filter(i=>i.reminder>=0&&i.status!=='done');
 const planned=eligible.map(i=>!i.start&&i.due?{...i,start:zonedISO(i.due+'T09:00',i.timezone),end:zonedISO(i.due+'T09:05',i.timezone),repeat:'none' as const}:i);
 return occurrences(planned,new Date(now-15*60000),new Date(now+8*86400000)).filter(i=>{const due=Date.parse(i.start!)-i.reminder*60000;return due<=now&&due>now-15*60000;});
}
export function reminderKey(userId:string,item:Item,channel:string){return JSON.stringify([userId,item.id,item.start,item.reminder,channel]);}
export async function pushEndpointFingerprint(endpoint:string){
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(endpoint));
 return Array.from(new Uint8Array(bytes),byte=>byte.toString(16).padStart(2,'0')).join('');
}
