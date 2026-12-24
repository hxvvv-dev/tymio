import {z} from 'zod';
import {guard,db,userItems,ApiError} from '@/lib/tempo-server';
import {authorizedNote,pendingEventNotes,readEventNote,eventNotesEnabled} from '@/lib/event-notes-server';
export const GET=(req:Request)=>guard(req,async u=>{const p=new URL(req.url).searchParams;if(p.has('id'))return readEventNote(u.userId,z.string().min(1).max(160).parse(p.get('id')),z.string().datetime({offset:true}).parse(p.get('start')));return {enabled:await eventNotesEnabled(u.userId),pending:(await pendingEventNotes(u.userId,await userItems(u.userId))).slice(0,5).map(i=>({id:i.id,title:i.title,start:i.start,end:i.end}))};});
const command=z.discriminatedUnion('action',[
 z.object({action:z.literal('preference'),enabled:z.boolean()}),
 z.object({action:z.literal('dismiss'),id:z.string().min(1).max(160),start:z.string().datetime({offset:true})}),
 z.object({action:z.literal('save'),id:z.string().min(1).max(160),start:z.string().datetime({offset:true}),text:z.string().max(10000),version:z.number().int().min(0)})]);
export const POST=(req:Request)=>guard(req,async u=>{const b=command.parse(await req.json());if(b.action==='preference'){await db().prepare('INSERT INTO event_note_preferences(user_id,enabled) VALUES(?,?) ON CONFLICT(user_id) DO UPDATE SET enabled=excluded.enabled').bind(u.userId,Number(b.enabled)).run();return {enabled:b.enabled};}
 const item=await authorizedNote(u.userId,b.id,b.start),now=new Date().toISOString();
 if(b.action==='dismiss'){await db().prepare("INSERT INTO event_notes(user_id,item_id,start,text,dismissed,version,updated_at) VALUES(?,?,?,'',1,0,?) ON CONFLICT(user_id,item_id,start) DO UPDATE SET dismissed=1").bind(u.userId,item.id,item.start,now).run();return {dismissed:true};}
 const result=await db().prepare('INSERT INTO event_notes(user_id,item_id,start,text,dismissed,version,updated_at) SELECT ?,?,?,?,1,1,? WHERE ?=0 ON CONFLICT(user_id,item_id,start) DO UPDATE SET text=excluded.text,dismissed=1,version=event_notes.version+1,updated_at=excluded.updated_at WHERE event_notes.version=?').bind(u.userId,item.id,item.start,b.text,now,b.version,b.version).run();
 // Existing notes need an UPDATE when their expected version is not zero.
 if(!result.meta.changes&&b.version>0){const update=await db().prepare('UPDATE event_notes SET text=?,dismissed=1,version=version+1,updated_at=? WHERE user_id=? AND item_id=? AND start=? AND version=?').bind(b.text,now,u.userId,item.id,item.start,b.version).run();if(update.meta.changes)return {saved:true,version:b.version+1};}
 if(!result.meta.changes)throw new ApiError(409,'Cette note a changé sur un autre appareil. Rouvrez-la avant de modifier son contenu.');return {saved:true,version:b.version+1};
});
