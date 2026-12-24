import {getRequestLocale} from './locale';
import {englishError} from './i18n/errors';
import {supabaseIdentityReady,supabaseDataEnabled,supabaseState,supabaseRole,supabaseItems,supabaseSettings,supabaseSaveItem,supabaseDeleteItem} from './supabase/data';
import {env} from 'cloudflare:workers';
import {getChatGPTUser} from '@/app/chatgpt-auth';
import {authConfig,supabaseServer} from './supabase/server';
import {defaultSettings,type Item,type Settings,conflicts} from './tempo-types';
import {z} from 'zod';
export class ApiError extends Error{constructor(public status:number,message:string){super(message);}}
export function db(){if(!env.DB)throw new ApiError(503,'Le stockage est momentanément indisponible. Réessayez sans fermer votre formulaire.');return env.DB;}
export async function identity(){const config=authConfig();let user;if(config.enabled){if(!config.ready)throw new ApiError(503,'La connexion Tymio doit être configurée.');const client=await supabaseServer();const {data,error}=await client.auth.getUser();const u=data.user;user=!error&&u?{userId:'supabase:'+u.id,email:u.email||'',displayName:u.user_metadata.full_name||u.email||'Utilisateur',fullName:u.user_metadata.full_name||null}:null;}else{user=await getChatGPTUser();}if(!user)throw new ApiError(401,'Connectez-vous pour accéder à votre calendrier.');if(user.userId.startsWith('supabase:')&&await db().prepare('SELECT user_id FROM account_deletions WHERE user_id=?').bind(user.userId).first())throw new ApiError(403,'La suppression de ce compte est en cours. Reprenez-la depuis Mon compte.');if(supabaseDataEnabled()){await supabaseIdentityReady();return user;}const store=db();await store.prepare('INSERT OR IGNORE INTO profiles (id,name,settings) VALUES (?,?,?)').bind(user.userId,user.fullName||user.displayName,JSON.stringify(defaultSettings)).run();await store.prepare('UPDATE profiles SET email=? WHERE id=?').bind(user.email||null,user.userId).run();const id='personal-'+user.userId;await store.batch([store.prepare('INSERT OR IGNORE INTO calendars (id,owner,name,color,shared) VALUES (?,?,?,?,0)').bind(id,user.userId,'Personnel','#5273d8'),store.prepare('INSERT OR IGNORE INTO members (calendar_id,user_id,role) VALUES (?,?,?)').bind(id,user.userId,'owner')]);return user;}
export async function role(userId:string,calendarId:string,write=false){if(supabaseDataEnabled())return supabaseRole(calendarId,write);const member=await db().prepare('SELECT m.role,c.shared FROM members m JOIN calendars c ON c.id=m.calendar_id WHERE m.user_id=? AND m.calendar_id=?').bind(userId,calendarId).first<{role:string;shared:number}>();if(!member||(write&&(member.role==='reader'||member.shared===1&&member.role!=='owner')))throw new ApiError(403,'Vous n’avez pas les droits nécessaires sur ce calendrier.');return member.role;}
export function toItem(r:{id:string;calendar_id:string;data:string;version:number}):Item{return {...JSON.parse(r.data),id:r.id,calendarId:r.calendar_id,version:r.version};}
export async function userItems(userId:string){if(supabaseDataEnabled())return supabaseItems();const rows=await db().prepare('SELECT i.* FROM items i JOIN members m ON i.calendar_id=m.calendar_id WHERE m.user_id=?').bind(userId).all<any>();return rows.results.map(toItem);}
export async function settingsFor(id:string):Promise<Settings>{if(supabaseDataEnabled())return supabaseSettings();const p=await db().prepare('SELECT settings FROM profiles WHERE id=?').bind(id).first<{settings:string}>();return {...defaultSettings,...JSON.parse(p?.settings||'{}')};}
const date=z.string().datetime({offset:true}).nullable();
export const itemSchema=z.object({id:z.string().min(1).max(160),calendarId:z.string().min(1).max(160),version:z.number().int().min(0),kind:z.enum(['event','task']),title:z.string().trim().min(1).max(180),category:z.string().max(60),start:date,end:date,due:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),duration:z.number().int().min(5).max(1440),priority:z.enum(['low','normal','high']),status:z.enum(['todo','doing','done']),location:z.string().max(300),notes:z.string().max(5000),reminder:z.number().int().min(-1).max(10080),repeat:z.enum(['none','daily','weekly','monthly']),repeatUntil:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),timezone:z.string().max(80).refine(v=>{try{new Intl.DateTimeFormat('fr',{timeZone:v});return true;}catch{return false;}}),flexible:z.boolean(),participants:z.array(z.string().max(100)).max(30),assigneeIds:z.array(z.string().min(1).max(160)).max(100).default([]),workType:z.enum(['work','client','meeting','travel','training','absence','internal']).optional(),exceptions:z.array(z.string().datetime({offset:true})).max(200).optional()}).refine(i=>i.kind==='task'||!!(i.start&&i.end),'Un rendez-vous doit avoir un début et une fin.').refine(i=>(i.start===null)===(i.end===null),'Le début et la fin doivent être renseignés ensemble.').refine(i=>i.repeat==='none'||!!i.start,'Planifiez la tâche avant d’activer sa répétition.').refine(i=>!i.start||!i.end||new Date(i.end)>new Date(i.start),'La fin doit être après le début.');
export async function saveItem(userId:string,input:unknown,allowConflict=false){const parsed=itemSchema.safeParse(input);if(!parsed.success)throw new ApiError(400,parsed.error.issues[0]?.message||'Événement invalide.');const item=parsed.data;await requireItemFeature(userId,item);if(supabaseDataEnabled()){const previous=(await userItems(userId)).find(i=>i.id===item.id);if(previous)await requireItemFeature(userId,previous);return supabaseSaveItem(input,allowConflict);}await role(userId,item.calendarId,true);const old=await db().prepare('SELECT * FROM items WHERE id=?').bind(item.id).first<any>();if(old){await requireItemFeature(userId,JSON.parse(old.data));await role(userId,old.calendar_id,true);if(old.version!==item.version)throw new ApiError(409,'Cet élément a été modifié ailleurs. Actualisez avant de réessayer.');}else if(item.version!==0)throw new ApiError(409,'Cet élément n’existe plus.');await validateAssignments(item);if(!allowConflict&&item.start){const overlap=conflicts(item as Item,await itemsForCalendarConflicts(userId));if(overlap.length)throw new ApiError(409,'Conflit avec « '+overlap[0].title+' ». Choisissez un autre horaire ou autorisez le chevauchement.');}const now=new Date().toISOString(),data=JSON.stringify({...item,origin:await eventOrigin(userId,item.calendarId),version:(old?.version||0)+1}),hid=crypto.randomUUID();
const write=old?db().prepare('UPDATE items SET calendar_id=?,data=?,version=version+1,updated_at=?,updated_by=? WHERE id=? AND version=?').bind(item.calendarId,data,now,userId,item.id,item.version):db().prepare('INSERT OR IGNORE INTO items (id,calendar_id,data,version,updated_at,updated_by) VALUES (?,?,?,1,?,?)').bind(item.id,item.calendarId,data,now,userId);
const log=db().prepare('INSERT INTO history (id,user_id,calendar_id,item_id,before,after,label,at,undone) SELECT ?,?,?,?,?,?,?,?,0 WHERE changes()>0').bind(hid,userId,item.calendarId,item.id,old?.data||null,data,(old?'Modification : ':'Création : ')+item.title,now);
const results=await db().batch([write,log]);if(!results[0].meta.changes)throw new ApiError(409,'Une modification concurrente a été détectée. Actualisez le calendrier.');return {item:{...item,version:(old?.version||0)+1},historyId:hid};}
export async function deleteItem(userId:string,id:string,version:number){if(supabaseDataEnabled()){const previous=(await userItems(userId)).find(i=>i.id===id);if(previous)await requireItemFeature(userId,previous);return supabaseDeleteItem(id,version);}const old=await db().prepare('SELECT * FROM items WHERE id=?').bind(id).first<any>();if(!old)throw new ApiError(404,'Élément introuvable.');await role(userId,old.calendar_id,true);await requireItemFeature(userId,JSON.parse(old.data));if(old.version!==version)throw new ApiError(409,'Cet élément a changé. Actualisez le calendrier.');const data=JSON.parse(old.data);const hid=crypto.randomUUID();const results=await db().batch([db().prepare('UPDATE items SET updated_by=? WHERE id=? AND version=?').bind(userId,id,version),db().prepare('DELETE FROM items WHERE id=? AND version=?').bind(id,version),db().prepare('INSERT INTO history (id,user_id,calendar_id,item_id,before,after,label,at,undone) SELECT ?,?,?,?,?,NULL,?,?,0 WHERE changes()>0').bind(hid,userId,old.calendar_id,id,old.data,'Suppression : '+data.title,new Date().toISOString())]);if(!results[1].meta.changes)throw new ApiError(409,'Cet élément a changé.');return {historyId:hid};}
const routeFeatures:Partial<Record<string,'ai'|'tasks'>>={
 '/api/assistant':'ai',
 '/api/transcribe':'ai',
 '/api/daily':'tasks',
};
export async function guard(request:Request,fn:(u:Awaited<ReturnType<typeof identity>>)=>Promise<unknown>){
 try{
  const url=new URL(request.url);
  if(request.method!=='GET'){
   const origin=request.headers.get('origin');
   if(origin&&origin!==url.origin)throw new ApiError(403,'Origine non autorisée.');
  }
  const user=await identity();
  const path=url.pathname;
  if(path==='/api/business'||path.startsWith('/api/business/')){
   const {hasBusinessAccess}=await import('./billing-server');
   if(!hasBusinessAccess(user.userId))throw new ApiError(402,'Un abonnement Tymio Business est nécessaire pour accéder à cet espace.');
  }
  const feature=path==='/api/mail'||path.startsWith('/api/mail/')?'mailDocuments':routeFeatures[path];
  if(feature){
   const {requirePlanFeature}=await import('./billing-server');
   await requirePlanFeature(user.userId,feature);
  }
  return Response.json(await fn(user),{headers:{'Cache-Control':'no-store'}});
 }catch(error){
  const localise=getRequestLocale(request)==='en'?englishError:(message:string)=>message;
  if(error instanceof z.ZodError)return Response.json({error:localise(error.issues[0]?.message||'Données invalides.')},{status:400,headers:{'Cache-Control':'no-store'}});
  if(!(error instanceof ApiError))console.error('Tymio API',error instanceof Error?error.name:'UnknownError');
  return Response.json({error:localise(error instanceof ApiError?error.message:'Impossible de terminer cette action. Vos données saisies sont conservées.')},{status:error instanceof ApiError?error.status:500,headers:{'Cache-Control':'no-store'}});
 }
}

export async function validateAssignments(item:Pick<Item,'calendarId'|'assigneeIds'>){
 const ids=[...new Set(item.assigneeIds||[])];if(!ids.length)return;
 const cal=await db().prepare('SELECT shared FROM calendars WHERE id=?').bind(item.calendarId).first<{shared:number}>();
 if(!cal?.shared)throw new ApiError(400,'L’attribution à un membre nécessite un calendrier de groupe.');
 const members=await db().prepare('SELECT user_id FROM members WHERE calendar_id=?').bind(item.calendarId).all<{user_id:string}>();
 if(ids.some(id=>!members.results.some(m=>m.user_id===id)))throw new ApiError(400,'Une personne sélectionnée ne fait pas partie du groupe.');
}
export async function eventOrigin(userId:string,calendarId:string){const c=await db().prepare('SELECT name,shared FROM calendars WHERE id=?').bind(calendarId).first<{name:string;shared:number}>();if(!c?.shared)return undefined;const p=await db().prepare('SELECT name FROM profiles WHERE id=?').bind(userId).first<{name:string}>();return {actorId:userId,actorName:p?.name||'Le leader',groupName:c.name};}

export async function requireItemFeature(userId:string,item:unknown){
 if(!item||typeof item!=='object')return;
 const value=item as {kind?:string;series?:unknown;detached?:unknown};
 if(value.kind==='task'){
  const {requirePlanFeature}=await import('./billing-server');
  await requirePlanFeature(userId,'tasks');
 }
 if(value.series)await requireItemFeature(userId,value.series);
 if(value.detached)await requireItemFeature(userId,value.detached);
}

// Only tasks accessible in the active storage mode occupy calendar slots.
export async function itemsForCalendarConflicts(userId:string){
 const items=await userItems(userId);
 if(!items.some(i=>i.kind==='task'))return items;
 const {productAccess}=await import('./billing-server');
 return (await productAccess(userId)).tasks?items:items.filter(i=>i.kind==='event');
}
