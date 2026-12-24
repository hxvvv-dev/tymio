import {supabaseDataEnabled,supabaseCalendar} from '@/lib/supabase/data';
import {requirePlanFeature} from '@/lib/billing-server';
import {db,guard,role,ApiError} from '@/lib/tempo-server';
export async function POST(req:Request){return guard(req,async u=>{
 const b=await req.json() as any;if(b.action==='create'&&b.shared===false&&b.kind==='professional')await requirePlanFeature(u.userId,'professional');if(supabaseDataEnabled())return supabaseCalendar(b,req.url);
 if(b.action==='create'){
  const name=String(b.name||'').trim().slice(0,80);if(!name)throw new ApiError(400,'Donnez un nom au calendrier.');
  const id=crypto.randomUUID(),shared=b.shared===false?0:1,kind=shared?'group':b.kind==='professional'?'professional':'personal';
  await db().batch([db().prepare('INSERT INTO calendars (id,owner,name,color,shared,kind) VALUES (?,?,?,?,?,?)').bind(id,u.userId,name,/^#[0-9a-f]{6}$/i.test(b.color)?b.color:'#dc9550',shared,kind),db().prepare('INSERT INTO members (calendar_id,user_id,role) VALUES (?,?,?)').bind(id,u.userId,'owner')]);return {id};
 }
 if(b.action==='join'){
  const token=String(b.token||'').trim();if(!token||token.length>200)throw new ApiError(400,'Code d’invitation invalide.');
  const inv=await db().prepare('SELECT i.calendar_id FROM invitations i JOIN calendars c ON c.id=i.calendar_id WHERE i.token=? AND i.expires_at>? AND i.used_by IS NULL AND i.revoked=0 AND c.shared=1 AND (i.target_user_id IS NULL OR i.target_user_id=?)').bind(token,new Date().toISOString(),u.userId).first<{calendar_id:string}>();
  if(!inv)throw new ApiError(400,'Invitation indisponible, expirée ou réservée à un autre compte.');
  if(await db().prepare('SELECT 1 FROM members WHERE calendar_id=? AND user_id=?').bind(inv.calendar_id,u.userId).first())throw new ApiError(400,'Vous êtes déjà membre de ce calendrier.');
  const joined=await db().batch([db().prepare('UPDATE invitations SET used_by=? WHERE token=? AND used_by IS NULL AND revoked=0 AND expires_at>? AND (target_user_id IS NULL OR target_user_id=?) AND EXISTS (SELECT 1 FROM calendars WHERE id=invitations.calendar_id AND shared=1)').bind(u.userId,token,new Date().toISOString(),u.userId),db().prepare("INSERT OR IGNORE INTO members (calendar_id,user_id,role) SELECT calendar_id,?,'reader' FROM invitations WHERE token=? AND changes()>0").bind(u.userId,token)]);
  if(!joined[0].meta.changes)throw new ApiError(409,'Cette invitation vient d’être utilisée ou révoquée.');return {joined:true,calendarId:inv.calendar_id};
 }
 if(typeof b.calendarId!=='string'||await role(u.userId,b.calendarId)!=='owner')throw new ApiError(403,'Seul le leader peut gérer ce groupe.');
 if(['invite','list_invites','revoke','member'].includes(b.action)){
  const group=await db().prepare('SELECT 1 FROM calendars WHERE id=? AND owner=? AND shared=1').bind(b.calendarId,u.userId).first();
  if(!group)throw new ApiError(403,'Seuls les calendriers de groupe peuvent être partagés.');
 }
 if(b.action==='invite'){
  let target:string|null=null;
  if(b.email){const matches=await db().prepare('SELECT id FROM profiles WHERE lower(email)=?').bind(String(b.email).trim().toLowerCase()).all<{id:string}>();if(matches.results.length!==1)throw new ApiError(400,'Invitation directe indisponible pour cette adresse. Partagez un code avec le destinataire.');target=matches.results[0].id;if(target===u.userId)throw new ApiError(400,'Vous êtes déjà leader du groupe.');if(await db().prepare('SELECT 1 FROM members WHERE user_id=? AND calendar_id=?').bind(target,b.calendarId).first())throw new ApiError(400,'Cette personne fait déjà partie du groupe.');}
  const token=crypto.randomUUID()+crypto.randomUUID(),expires=new Date(Date.now()+7*86400000).toISOString();
  const writes=[db().prepare("INSERT INTO invitations (token,calendar_id,role,expires_at,target_user_id) VALUES (?,?,'reader',?,?)").bind(token,b.calendarId,expires,target)];
  if(target){const c=await db().prepare('SELECT name FROM calendars WHERE id=?').bind(b.calendarId).first<{name:string}>();writes.push(db().prepare("INSERT INTO inbox_notifications(id,user_id,kind,title,body,calendar_id,invitation_token,created_at) VALUES(?,?,'invitation',?,?,?,?,?)").bind(crypto.randomUUID(),target,'Invitation à '+c!.name,(u.fullName||u.displayName)+' vous invite à rejoindre ce groupe.',b.calendarId,token,new Date().toISOString()));}
  await db().batch(writes);return {url:new URL('/?invite='+token,req.url).toString(),code:token};
 }
 if(b.action==='list_invites'){const rows=await db().prepare('SELECT token,expires_at,used_by,revoked,target_user_id FROM invitations WHERE calendar_id=? ORDER BY expires_at DESC LIMIT 50').bind(b.calendarId).all();return {invitations:rows.results};}
 if(b.action==='revoke'){await db().prepare('UPDATE invitations SET revoked=1 WHERE token=? AND calendar_id=? AND used_by IS NULL').bind(String(b.token),b.calendarId).run();return {revoked:true};}
 if(b.action==='rename'){const name=String(b.name||'').trim().slice(0,80);if(!name)throw new ApiError(400,'Donnez un nom au calendrier.');await db().prepare('UPDATE calendars SET name=? WHERE id=?').bind(name,b.calendarId).run();return {saved:true};}
 if(b.action==='delete'){if(b.calendarId==='personal-'+u.userId)throw new ApiError(403,'Vous ne pouvez pas supprimer ce calendrier.');await db().batch([db().prepare('DELETE FROM history WHERE calendar_id=?').bind(b.calendarId),db().prepare('DELETE FROM calendars WHERE id=? AND owner=?').bind(b.calendarId,u.userId)]);return {deleted:true};}
 if(b.action==='member'){
  if(typeof b.userId!=='string'||b.userId===u.userId)throw new ApiError(403,'Le leader ne peut pas retirer son propre accès.');
  if(!['remove','reader'].includes(b.role))throw new ApiError(400,'Les membres standards disposent uniquement de la lecture.');
  if(b.role==='remove')await db().prepare("DELETE FROM members WHERE calendar_id=? AND user_id=? AND role!='owner'").bind(b.calendarId,b.userId).run();
  else await db().prepare("UPDATE members SET role='reader' WHERE calendar_id=? AND user_id=? AND role!='owner'").bind(b.calendarId,b.userId).run();return {saved:true};
 }
 throw new ApiError(400,'Action inconnue.');
});}
