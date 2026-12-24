import {supabaseDataEnabled,supabaseOccurrence} from '@/lib/supabase/data';
import {ApiError,db,guard,itemSchema,role,toItem,userItems,validateAssignments,eventOrigin,requireItemFeature,itemsForCalendarConflicts} from '@/lib/tempo-server';
import {conflicts,occurrences,type Item} from '@/lib/tempo-types';

// One transaction keeps the recurring series and its detached event together.
export async function POST(req:Request){return guard(req,async u=>{
  const body=await req.json() as {item:Item;allowConflict?:boolean};
  await requireItemFeature(u.userId,body.item);if(supabaseDataEnabled()){const source=(await userItems(u.userId)).find(i=>i.id===body.item?.id);await requireItemFeature(u.userId,source);return supabaseOccurrence(body);}
  const parsed=itemSchema.safeParse(body.item);
  if(!parsed.success||!body.item.occurrence)throw new ApiError(400,'Occurrence invalide.');
  const row=await db().prepare('SELECT * FROM items WHERE id=?').bind(parsed.data.id).first<any>();
  if(!row)throw new ApiError(404,'Cette série n’existe plus.');
  const source=toItem(row);await requireItemFeature(u.userId,source);
  await role(u.userId,source.calendarId,true);
  await role(u.userId,parsed.data.calendarId,true);
  if(source.version!==parsed.data.version)throw new ApiError(409,'Cette série a changé. Actualisez avant de réessayer.');
  const stamp=body.item.occurrence,instant=new Date(stamp);
  if(!Number.isFinite(instant.getTime())||source.repeat==='none'||!occurrences([source],instant,new Date(instant.getTime()+1)).some(i=>i.start===stamp))throw new ApiError(400,'Cette occurrence n’existe pas dans la série.');
  if((source.exceptions?.length||0)>=200)throw new ApiError(400,'Cette série contient trop d’exceptions. Créez une nouvelle série.');
  const series={...source,exceptions:[...(source.exceptions||[]),stamp],version:source.version+1};
  const detached:Item={...parsed.data,id:crypto.randomUUID(),version:1,repeat:'none',repeatUntil:null,exceptions:[]};
  await validateAssignments(detached);detached.origin=await eventOrigin(u.userId,detached.calendarId);
  const all=(await itemsForCalendarConflicts(u.userId)).map(i=>i.id===source.id?series:i);
  const overlap=body.allowConflict?[]:conflicts(detached,all);
  if(overlap.length)throw new ApiError(409,'Conflit avec « '+overlap[0].title+' ». Choisissez un autre horaire ou autorisez le chevauchement.');
  const now=new Date().toISOString(),historyId=crypto.randomUUID();
  const after=JSON.stringify({occurrenceEdit:true,series,detached});
  const result=await db().batch([
    db().prepare('UPDATE items SET data=?,version=version+1,updated_at=?,updated_by=? WHERE id=? AND version=?').bind(JSON.stringify(series),now,u.userId,source.id,source.version),
    db().prepare('INSERT INTO items (id,calendar_id,data,version,updated_at,updated_by) SELECT ?,?,?,1,?,? WHERE changes()>0').bind(detached.id,detached.calendarId,JSON.stringify(detached),now,u.userId),
    db().prepare('INSERT INTO history (id,user_id,calendar_id,item_id,before,after,label,at,undone) SELECT ?,?,?,?,?,?,?,?,0 WHERE changes()>0').bind(historyId,u.userId,source.calendarId,source.id,row.data,after,'Modification d’une occurrence : '+detached.title,now)
  ]);
  if(!result[0].meta.changes)throw new ApiError(409,'Cette série vient de changer. Actualisez le calendrier.');
  return {item:detached,historyId};
});}
