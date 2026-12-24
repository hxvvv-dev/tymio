import {pendingEventNotes} from './event-notes-server';
import {noteUrl} from './event-notes-domain';
import {productAccess} from './billing-server';
import {createClient} from '@supabase/supabase-js';
import {toItem} from './tempo-server';
import {env} from 'cloudflare:workers';
import {buildPushPayload} from '@block65/webcrypto-web-push';
import {db,ApiError,userItems} from './tempo-server';
import {allowedPushEndpoint,dueReminders,pushEndpointFingerprint,reminderKey} from './notification-domain';
import {reminderUrl} from './information-reminder';
import {authConfig} from './supabase/server';

export function notificationConfig(){const e=env as unknown as Record<string,string|undefined>;const scheduler=e.TYMIO_SCHEDULER_ENABLED==='true'&&!!e.TYMIO_JOB_TOKEN&&((e.TYMIO_DATA_PROVIDER||e.TEMPO_DATA_PROVIDER)!=='supabase'||!!e.SUPABASE_SECRET_KEY);return {
 pushReady:scheduler&&!!e.VAPID_PUBLIC_KEY&&!!e.VAPID_PRIVATE_KEY&&!!e.VAPID_SUBJECT,
 emailReady:scheduler&&!!e.RESEND_API_KEY&&!!e.TYMIO_EMAIL_FROM,
 publicKey:e.VAPID_PUBLIC_KEY||null,schedulerReady:scheduler,
};}
export async function notificationState(userId:string){
 const prefs=await db().prepare('SELECT email_enabled,push_enabled FROM notification_preferences WHERE user_id=?').bind(userId).first();
 const subscriptions=await db().prepare('SELECT endpoint,subscription FROM push_subscriptions WHERE user_id=?').bind(userId).all<{endpoint:string;subscription:string}>();
 const registeredDevices=await Promise.all(subscriptions.results.filter(row=>{
  try{const value=JSON.parse(row.subscription);return allowedPushEndpoint(row.endpoint)&&(value.expirationTime==null||value.expirationTime>Date.now());}catch{return false;}
 }).map(row=>pushEndpointFingerprint(row.endpoint)));
 return {...notificationConfig(),preferences:prefs||{email_enabled:0,push_enabled:0},registeredDevices};
}

type PushTestRow={status:string;error:string|null;updated_at:number};
function pushTestResult(row:PushTestRow,replayed=false){
 const status=row.status==='sent'?'accepted':row.status==='sending'?'pending':row.error==='push_unknown'?'uncertain':'failed';
 return {status,replayed,at:new Date(row.updated_at).toISOString(),received:false,message:status==='accepted'?'Le service push a accepté le test. Vérifiez le centre de notifications de cet appareil.':status==='pending'?'Le test a déjà été demandé. Sa réponse est encore en cours ; aucun second envoi n’a été effectué.':status==='uncertain'?'L’envoi est incertain. Vérifiez cet appareil avant de demander un nouveau test.':'Le test n’a pas été accepté. Vérifiez vos permissions puis réinscrivez cet appareil.'};
}

/** Explicit, generic test to the current user's registered device only. Never an automatic opt-in. */
export async function testPushNotification(userId:string,endpoint:string,requestId:string){
 if(!notificationConfig().pushReady)throw new ApiError(503,'Les rappels à distance nécessitent une configuration serveur.');
 if(!allowedPushEndpoint(endpoint))throw new ApiError(400,'Appareil non valide.');
 const store=db(),now=Date.now();
 const sub=await store.prepare('SELECT s.id,s.subscription FROM push_subscriptions s JOIN notification_preferences p ON p.user_id=s.user_id WHERE s.user_id=? AND s.endpoint=? AND p.push_enabled=1').bind(userId,endpoint).first<{id:string;subscription:string}>();
 if(!sub)throw new ApiError(409,'Cet appareil n’est pas inscrit pour les rappels de votre compte. Réinscrivez-le avant le test.');
 let subscription:any;try{subscription=JSON.parse(sub.subscription);}catch{throw new ApiError(409,'Réinscrivez cet appareil avant de tester les rappels.');}
 if(subscription.endpoint!==endpoint||subscription.expirationTime!=null&&subscription.expirationTime<=now){
  await store.prepare('DELETE FROM push_subscriptions WHERE id=? AND user_id=?').bind(sub.id,userId).run();
  throw new ApiError(410,'La souscription de cet appareil a expiré. Réinscrivez-le.');
 }
 const id='push-test:'+JSON.stringify([userId,requestId,sub.id]);
 const previous=await store.prepare('SELECT status,error,updated_at FROM reminder_deliveries WHERE id=? AND user_id=?').bind(id,userId).first<PushTestRow>();
 if(previous)return pushTestResult(previous,true);
 // The same atomic write claims the request and checks the account-wide one-minute limit.
 const claim=await store.prepare("INSERT OR IGNORE INTO reminder_deliveries(id,user_id,status,attempts,next_attempt,updated_at,lease_until) SELECT ?,?,'sending',1,0,?,? WHERE EXISTS(SELECT 1 FROM push_subscriptions s JOIN notification_preferences p ON p.user_id=s.user_id WHERE s.id=? AND s.user_id=? AND p.push_enabled=1) AND NOT EXISTS(SELECT 1 FROM reminder_deliveries WHERE user_id=? AND substr(id,1,10)='push-test:' AND updated_at>?)").bind(id,userId,now,now+30000,sub.id,userId,userId,now-60000).run();
 if(!claim.meta.changes){
  const repeated=await store.prepare('SELECT status,error,updated_at FROM reminder_deliveries WHERE id=? AND user_id=?').bind(id,userId).first<PushTestRow>();
  if(repeated)return pushTestResult(repeated,true);
  throw new ApiError(429,'Attendez une minute entre deux tests et vérifiez que cet appareil est toujours inscrit.');
 }
 const e=env as unknown as Record<string,string|undefined>;
 let status='failed',error:string|null='push_unknown';
 try{
  const payload=await buildPushPayload({data:JSON.stringify({title:'Tymio · Test de rappel',body:'Ce test a été demandé sur cet appareil. Ouvrez Tymio pour vérifier vos réglages.',tag:id,url:'/?notificationTest=1'}),options:{ttl:300}},subscription,{subject:e.VAPID_SUBJECT!,publicKey:e.VAPID_PUBLIC_KEY!,privateKey:e.VAPID_PRIVATE_KEY!});
  const response=await fetch(endpoint,{...payload,redirect:'error',signal:AbortSignal.timeout(15000)});
  if(response.status===404||response.status===410)await store.prepare('DELETE FROM push_subscriptions WHERE id=? AND user_id=?').bind(sub.id,userId).run();
  status=response.ok?'sent':'failed';error=response.ok?null:'push_'+response.status;
 }catch{/* A network failure may follow delivery; do not resend the same request. */}
 const at=Date.now();
 await store.prepare('UPDATE reminder_deliveries SET status=?,error=?,updated_at=?,lease_until=0 WHERE id=? AND user_id=?').bind(status,error,at,id,userId).run();
 return pushTestResult({status,error,updated_at:at});
}
async function claim(id:string,userId:string,now:number){const result=await db().prepare("INSERT INTO reminder_deliveries(id,user_id,status,attempts,next_attempt,updated_at,lease_until) VALUES(?,?,'sending',1,0,?,?) ON CONFLICT(id) DO UPDATE SET status='sending',attempts=attempts+1,updated_at=excluded.updated_at,lease_until=excluded.lease_until WHERE reminder_deliveries.status!='sent' AND reminder_deliveries.attempts<3 AND reminder_deliveries.next_attempt<=? AND reminder_deliveries.lease_until<?").bind(id,userId,now,now+120000,now,now).run();return !!result.meta.changes;}
async function delivered(id:string,now:number,error?:string){await db().prepare('UPDATE reminder_deliveries SET status=?,updated_at=?,lease_until=0,next_attempt=?,error=? WHERE id=?').bind(error?'failed':'sent',now,now+60000,error||null,id).run();}
export async function runReminderJobs(){const conf=notificationConfig(),e=env as unknown as Record<string,string|undefined>;if(!conf.schedulerReady)throw new ApiError(503,'Planificateur non configuré.');
 const pg=authConfig().ready&&(e.TYMIO_DATA_PROVIDER||e.TEMPO_DATA_PROVIDER)==='supabase'?createClient(authConfig().url!,e.SUPABASE_SECRET_KEY!,{auth:{persistSession:false,autoRefreshToken:false}}):null;
 const prefs=await db().prepare('SELECT * FROM notification_preferences WHERE push_enabled=1 OR email_enabled=1').all<{user_id:string;email:string|null;email_enabled:number;push_enabled:number}>();
 let sent=0,failed=0;const now=Date.now(),deadline=now+20000;
 recipients: for(const p of prefs.results){if(Date.now()>=deadline)break;if(pg&&!/^supabase:[a-f0-9-]{36}$/.test(p.user_id))continue;const access=await productAccess(p.user_id);let source;if(pg){if(!/^supabase:[a-f0-9-]{36}$/.test(p.user_id))continue;const uid=p.user_id.slice(9);const profile=await pg.from('tymio_profiles').select('deletion_requested_at').eq('user_id',uid).maybeSingle();if(profile.error)throw new ApiError(503,'Vérification des comptes indisponible.');if(!profile.data||profile.data.deletion_requested_at)continue;const memberships=await pg.from('tymio_members').select('calendar_id').eq('user_id',uid);if(memberships.error)throw new ApiError(503,'Calendriers indisponibles.');const ids=memberships.data.map(m=>m.calendar_id);if(!ids.length)continue;const records=await pg.from('tymio_items').select('id,calendar_id,data,version').in('calendar_id',ids);if(records.error)throw new ApiError(503,'Rappels indisponibles.');source=records.data.map(r=>toItem({...r,data:JSON.stringify(r.data)}));}else source=await userItems(p.user_id);const items=[...dueReminders(source.filter(i=>access.tasks||i.kind==='event'),now).map(item=>({item,note:false})),...(access.voiceNotes?await pendingEventNotes(p.user_id,source,now,15*60000):[]).map(item=>({item,note:true}))];for(const {item,note} of items){
 const title=note?'Tymio · Votre note de rendez-vous':'Tymio · '+item.title,body=note?'Votre rendez-vous est terminé. Prenez un instant pour dicter votre note personnelle.':'Prévu le '+new Date(item.start!).toLocaleString('fr-FR',{timeZone:item.timezone,dateStyle:'short',timeStyle:'short'});
 if(p.push_enabled&&conf.pushReady){const subscriptions=await db().prepare('SELECT id,subscription FROM push_subscriptions WHERE user_id=?').bind(p.user_id).all<{id:string;subscription:string}>();for(const sub of subscriptions.results){if(Date.now()>=deadline)break recipients;const id=note?JSON.stringify([p.user_id,item.id,item.start,'end-note:'+sub.id]):reminderKey(p.user_id,item,'push:'+sub.id);if(!await claim(id,p.user_id,now))continue;try{const subscription=JSON.parse(sub.subscription);const payload=await buildPushPayload({data:JSON.stringify({title,body,tag:id,url:note?noteUrl(item):reminderUrl(item)}),options:{ttl:300}},subscription,{subject:e.VAPID_SUBJECT!,publicKey:e.VAPID_PUBLIC_KEY!,privateKey:e.VAPID_PRIVATE_KEY!});const response=await fetch(subscription.endpoint,{...payload,redirect:'error',signal:AbortSignal.timeout(15000)});if(response.status===404||response.status===410)await db().prepare('DELETE FROM push_subscriptions WHERE id=? AND user_id=?').bind(sub.id,p.user_id).run();if(!response.ok)throw new Error('push_'+response.status);await delivered(id,now);sent++;}catch(err){await delivered(id,now,err instanceof Error&&/^push_\d+$/.test(err.message)?err.message:'push_failed');failed++;}}}
 if(!note&&p.email_enabled&&p.email&&conf.emailReady){if(Date.now()>=deadline)break recipients;const id=reminderKey(p.user_id,item,'email');if(!await claim(id,p.user_id,now))continue;try{const key=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(id)))).map(x=>x.toString(16).padStart(2,'0')).join('');const response=await fetch('https://api.resend.com/emails',{method:'POST',headers:{Authorization:'Bearer '+e.RESEND_API_KEY,'Content-Type':'application/json','Idempotency-Key':key},body:JSON.stringify({from:e.TYMIO_EMAIL_FROM,to:[p.email],subject:title,text:body}),signal:AbortSignal.timeout(15000)});if(!response.ok)throw new Error('email_'+response.status);await delivered(id,now);sent++;}catch{await delivered(id,now,'email_failed');failed++;}}
 }}
 await db().prepare('INSERT INTO scheduler_runs(id,at,summary) VALUES(?,?,?)').bind(crypto.randomUUID(),new Date(now).toISOString(),JSON.stringify({sent,failed})).run();
 await db().prepare('DELETE FROM scheduler_runs WHERE at<?').bind(new Date(now-30*86400000).toISOString()).run();return {sent,failed};}
