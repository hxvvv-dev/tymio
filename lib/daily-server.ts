import {supabaseService,supabaseUserId} from './supabase/service';
import {env} from 'cloudflare:workers';
import {ApiError,db,userItems,settingsFor} from './tempo-server';
import {dailySources,type DailyEntry} from './daily-domain';
import {zonedInput,type Item} from './tempo-types';
import type {MailDocument} from './mail-domain';
import {mailAccess} from './mail-server';
import {supabaseDataEnabled,supabaseCommand} from './supabase/data';
export async function dailyDocuments(userId:string){if(!(await mailAccess(userId)).allowed)return [];if(supabaseDataEnabled()){const {data,error}=await supabaseService().from('tymio_documents').select('id,data,received_at').eq('user_id',supabaseUserId(userId)).eq('deleted',false).order('received_at',{ascending:false}).limit(1000);if(error)throw new ApiError(503,'Documents indisponibles.');return data.map(r=>({...r.data,id:r.id,received:r.received_at}) as MailDocument);}
 const rows=await db().prepare('SELECT id,data FROM mail_documents WHERE user_id=? AND deleted=0 ORDER BY received DESC LIMIT 1000').bind(userId).all<{id:string;data:string}>();return rows.results.map(r=>({...JSON.parse(r.data),id:r.id}) as MailDocument);}
export function personalDailyItems(items:Item[],userId:string){return items.filter(i=>{const ids=(i as Item&{assigneeIds?:string[]}).assigneeIds;return !ids?.length||ids.includes(userId);});}
export async function generateDaily(userId:string,allItems:Item[],docs:MailDocument[],timezone:string,now=new Date()){
 const items=personalDailyItems(allItems,userId),day=zonedInput(now.toISOString(),timezone).slice(0,10),sources=dailySources(items,docs,day,timezone),store=db();
 let postgresEntries:DailyEntry[]|undefined;
 if(supabaseDataEnabled()){postgresEntries=(await supabaseCommand('daily_sync',{sources})).entries;}else{
 for(let offset=0;offset<sources.length;offset+=50)await store.batch(sources.slice(offset,offset+50).map(s=>store.prepare('INSERT INTO daily_entries(id,user_id,source_kind,source_id,source_key,title,day,rank,time,priority) VALUES(?,?,?,?,?,?,?,?,?,?) ON CONFLICT(user_id,source_key) DO UPDATE SET title=excluded.title,day=excluded.day,rank=excluded.rank,time=excluded.time,priority=excluded.priority,version=daily_entries.version+1 WHERE daily_entries.edited=0 AND (daily_entries.title!=excluded.title OR daily_entries.day!=excluded.day OR daily_entries.time IS NOT excluded.time OR daily_entries.rank!=excluded.rank OR daily_entries.priority!=excluded.priority)').bind(crypto.randomUUID(),userId,s.source_kind,s.source_id,s.source_key,s.title,s.day,s.rank,s.time,s.priority)));
 await store.prepare('INSERT INTO daily_generations(user_id,day,timezone,last_attempt) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET day=excluded.day,timezone=excluded.timezone,last_attempt=excluded.last_attempt').bind(userId,day,timezone,now.getTime()).run();
 }
 const rows=postgresEntries?{results:postgresEntries}:await store.prepare("SELECT * FROM daily_entries WHERE user_id=? AND day=? ORDER BY done,rank,COALESCE(time,'z'),title").bind(userId,day).all<DailyEntry>();
 const keys=new Set(sources.map(s=>s.source_key)),itemIds=new Set(items.map(i=>i.id)),docIds=new Set(docs.map(d=>d.id));
 const entries=rows.results.filter(r=>r.source_kind==='manual'||(r.source_kind==='document'?docIds.has(r.source_id):itemIds.has(r.source_id))&&(r.edited||keys.has(r.source_key)));
 return {day,timezone,entries,summary:`${entries.filter(x=>!x.done&&x.source_kind==='event').length} rendez-vous, ${entries.filter(x=>!x.done&&['task','manual'].includes(x.source_kind)).length} tâches et ${entries.filter(x=>!x.done&&x.source_kind==='document').length} documents à traiter.`};
}
export async function dailyState(userId:string){const [items,docs,settings]=await Promise.all([userItems(userId),dailyDocuments(userId),settingsFor(userId)]);return generateDaily(userId,items,docs,settings.timezone);}
export async function runDailyJobs(){
 if((env as unknown as Record<string,string>).TYMIO_SCHEDULER_ENABLED!=='true')throw new ApiError(503,'Planificateur non configuré.');
 if(supabaseDataEnabled())return runPostgresDailyJobs();
 const profiles=await db().prepare('SELECT p.id,p.settings FROM profiles p LEFT JOIN daily_generations g ON g.user_id=p.id WHERE NOT EXISTS(SELECT 1 FROM account_deletions d WHERE d.user_id=p.id) ORDER BY COALESCE(g.last_attempt,0) LIMIT 20').all<{id:string;settings:string}>();let generated=0;const now=new Date();
 for(const p of profiles.results){const timezone=JSON.parse(p.settings||'{}').timezone||'Europe/Paris',local=zonedInput(now.toISOString(),timezone),day=local.slice(0,10);if(Number(local.slice(11,13))<5){await db().prepare('INSERT INTO daily_generations(user_id,day,timezone,last_attempt) VALUES(?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET last_attempt=excluded.last_attempt').bind(p.id,'',timezone,now.getTime()).run();continue;}const done=await db().prepare('SELECT day FROM daily_generations WHERE user_id=?').bind(p.id).first<{day:string}>();if(done?.day===day){await db().prepare('UPDATE daily_generations SET last_attempt=? WHERE user_id=?').bind(now.getTime(),p.id).run();continue;}await generateDaily(p.id,await userItems(p.id),await dailyDocuments(p.id),timezone,now);generated++;}
 return {generated};
}

async function runPostgresDailyJobs(){
 const client=supabaseService(),claimed=await client.rpc('tymio_daily_due_users',{batch_size:20});
 if(claimed.error)throw new ApiError(503,'Génération quotidienne indisponible.');
 let generated=0,failed=0;const deadline=Date.now()+20000;
 for(const profile of claimed.data||[]){
  if(Date.now()>deadline)break;
  try{
   const memberships=await client.from('tymio_members').select('calendar_id').eq('user_id',profile.user_id);if(memberships.error)throw memberships.error;
   const ids=memberships.data.map(m=>m.calendar_id),items:Item[]=[];
   if(ids.length)for(let offset=0;;offset+=1000){const rows=await client.from('tymio_items').select('id,calendar_id,data,version').in('calendar_id',ids).order('id').range(offset,offset+999);if(rows.error)throw rows.error;items.push(...rows.data.map(r=>({...r.data,id:r.id,calendarId:r.calendar_id,version:r.version}) as Item));if(rows.data.length<1000)break;if(offset>=9000)throw new Error('daily_source_limit');}
   const documents=await client.from('tymio_documents').select('id,data,received_at').eq('user_id',profile.user_id).eq('deleted',false).order('received_at',{ascending:false}).limit(1000);if(documents.error)throw documents.error;
   const docs=documents.data.map(d=>({...d.data,id:d.id,received:d.received_at}) as MailDocument),timezone=profile.settings?.timezone||'Europe/Paris',now=new Date(),day=zonedInput(now.toISOString(),timezone).slice(0,10);
   const sources=dailySources(personalDailyItems(items,'supabase:'+profile.user_id),docs,day,timezone);
   const result=await client.rpc('tymio_daily_sync_service',{user_id:profile.user_id,sources});if(result.error)throw result.error;generated++;
  }catch{failed++;}
 }
 return {generated,failed};
}
