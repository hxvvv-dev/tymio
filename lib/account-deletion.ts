import {assertBusinessAccountDeletion,businessAccountCleanupStatements} from './business-account';
import {purgeMailObjects} from './mail-blob-cleanup';
import {env} from 'cloudflare:workers';
import {createClient} from '@supabase/supabase-js';
import {db,ApiError} from './tempo-server';
import {authConfig,supabaseServer} from './supabase/server';
import {supabaseDataEnabled} from './supabase/data';
import {bucket,objectKey,withMailWrite} from './mail-server';
export function accountDeletionReady(){return authConfig().ready&&!!(env as unknown as Record<string,string>).SUPABASE_SECRET_KEY;}
/** The authenticated user is always resolved server-side. No arbitrary user ID input. */
export async function deleteOwnAccount(){
 const v=env as unknown as Record<string,string>;if(!accountDeletionReady())throw new ApiError(503,'Suppression : configuration serveur requise.');
 const client=await supabaseServer(),{data:{user},error}=await client.auth.getUser();if(error||!user)throw new ApiError(401,'Connectez-vous à nouveau.');
 const userId='supabase:'+user.id,admin=createClient(authConfig().url!,v.SUPABASE_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
 await assertBusinessAccountDeletion(userId);
 const subscriptions=await db().prepare("SELECT id FROM billing_subscriptions WHERE user_id=? AND status NOT IN ('canceled','incomplete_expired') LIMIT 1").bind(userId).first();
 if(subscriptions)throw new ApiError(409,'Résiliez votre abonnement et attendez sa fin avant de supprimer le compte. Votre calendrier reste accessible jusque-là.');
 const customer=await db().prepare('SELECT customer_id FROM billing_customers WHERE user_id=?').bind(userId).first<{customer_id:string}>();
 if(customer&&!v.STRIPE_SECRET_KEY)throw new ApiError(503,'La suppression du compte de facturation nécessite la configuration Stripe.');
 if(customer){const response=await fetch('https://api.stripe.com/v1/subscriptions?'+new URLSearchParams({customer:customer.customer_id,status:'all',limit:'100'}),{headers:{Authorization:'Bearer '+v.STRIPE_SECRET_KEY},signal:AbortSignal.timeout(12000)});if(!response.ok)throw new ApiError(503,'Vérification Stripe indisponible. Aucune suppression effectuée.');const result=await response.json() as {data:{status:string}[];has_more:boolean};if(result.has_more||result.data.some(s=>!['canceled','incomplete_expired'].includes(s.status)))throw new ApiError(409,'Un abonnement Stripe doit être clôturé avant la suppression.');}
 return withMailWrite(userId,async()=>{
 const syncing=await db().prepare('SELECT id FROM mailboxes WHERE user_id=? AND lease_until>? LIMIT 1').bind(userId,Date.now()).first();if(syncing)throw new ApiError(409,'Attendez la fin de la synchronisation e-mail puis réessayez.');
 const billing=await db().prepare('SELECT user_id FROM billing_locks WHERE user_id=? AND expires>?').bind(userId,Date.now()).first();if(billing)throw new ApiError(409,'Une opération de facturation est en cours. Réessayez ensuite.');
 await assertBusinessAccountDeletion(userId);
 await db().prepare("INSERT INTO account_deletions(user_id,requested_at,status) VALUES(?,?,'pending') ON CONFLICT(user_id) DO UPDATE SET status='pending',error=NULL").bind(userId,new Date().toISOString()).run();
 try{await assertBusinessAccountDeletion(userId);}catch(error){await db().prepare('DELETE FROM account_deletions WHERE user_id=?').bind(userId).run();throw error;}
 try{
 if(supabaseDataEnabled()){const marked=await admin.from('tymio_profiles').update({deletion_requested_at:new Date().toISOString()}).eq('user_id',user.id);if(marked.error)throw new Error('pg_deletion_mark');}
 if(customer){const response=await fetch('https://api.stripe.com/v1/customers/'+encodeURIComponent(customer.customer_id),{method:'DELETE',headers:{Authorization:'Bearer '+v.STRIPE_SECRET_KEY},signal:AbortSignal.timeout(12000)});if(!response.ok)throw new Error('stripe_customer_delete');}
 // Remove every user-scoped blob, including uploads interrupted before metadata commit.
 await purgeMailObjects(bucket(),await objectKey(userId,''));
 await db().batch([
 ...businessAccountCleanupStatements(userId),
 db().prepare('DELETE FROM mail_files WHERE document_id IN (SELECT id FROM mail_documents WHERE user_id=?)').bind(userId),
 db().prepare('DELETE FROM history WHERE user_id=? OR calendar_id IN (SELECT id FROM calendars WHERE owner=?)').bind(userId,userId),
 db().prepare('DELETE FROM calendars WHERE owner=?').bind(userId),
 db().prepare('DELETE FROM members WHERE user_id=?').bind(userId),
 db().prepare('DELETE FROM invitations WHERE used_by=?').bind(userId),
 ...['onboarding_progress','event_notes','event_note_preferences','enterprise_configurations','inbox_notifications','daily_entries','daily_generations','mail_seen','mail_documents','mailboxes','mail_oauth','notification_preferences','push_subscriptions','reminder_deliveries','plan_entitlements','billing_subscriptions','billing_customers','billing_locks'].map(table=>db().prepare(`DELETE FROM ${table} WHERE user_id=?`).bind(userId)),
 db().prepare('DELETE FROM ai_usage WHERE bucket LIKE ? OR bucket LIKE ?').bind('user:'+userId+':%','mail:%:'+userId+':%'),db().prepare('DELETE FROM profiles WHERE id=?').bind(userId)]);
 // Delete Auth last. Its FK cascades remove PostgreSQL data; no real account is deleted by tests.
 const {data:{session}}=await client.auth.getSession();if(session){const revoked=await admin.auth.admin.signOut(session.access_token,'global');if(revoked.error)throw new Error('session_revoke');}
 const deleted=await admin.auth.admin.deleteUser(user.id);if(deleted.error)throw new Error('auth_delete');
 await client.auth.signOut({scope:'global'});await db().prepare('DELETE FROM account_deletions WHERE user_id=?').bind(userId).run();return {deleted:true,redirect:'/connexion'};
 }catch{await db().prepare("UPDATE account_deletions SET status='failed',error='cleanup_incomplete' WHERE user_id=?").bind(userId).run();throw new ApiError(503,'La suppression est incomplète et l’accès aux données est suspendu. Réessayez ici ou contactez l’éditeur.');}
 });
}
