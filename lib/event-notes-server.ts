import {db,userItems,ApiError} from './tempo-server';
import {endedAppointments,noteKey,noteOccurrence} from './event-notes-domain';
import type {Item} from './tempo-types';
export async function eventNotesEnabled(userId:string){const row=await db().prepare('SELECT enabled FROM event_note_preferences WHERE user_id=?').bind(userId).first<{enabled:number}>();return row?.enabled!==0;}
export async function pendingEventNotes(userId:string,items:Item[],now=Date.now(),windowMs=24*3600000){
 if(!await eventNotesEnabled(userId))return [];
 const rows=await db().prepare('SELECT item_id,start FROM event_notes WHERE user_id=? AND dismissed=1').bind(userId).all<{item_id:string;start:string}>();
 const finished=new Set(rows.results.map(r=>JSON.stringify([r.item_id,r.start])));
 return endedAppointments(items,userId,now,windowMs).filter(i=>!finished.has(noteKey(i)));
}
export async function authorizedNote(userId:string,id:string,start:string){const item=noteOccurrence(await userItems(userId),id,start,Date.now());if(!item)throw new ApiError(404,'Ce rendez-vous terminé n’est plus accessible.');return item;}
export async function readEventNote(userId:string,id:string,start:string){const item=await authorizedNote(userId,id,start);const row=await db().prepare('SELECT text,version FROM event_notes WHERE user_id=? AND item_id=? AND start=?').bind(userId,id,item.start).first<{text:string;version:number}>();return {item,text:row?.text||'',version:row?.version||0};}
