import {supabaseServer} from '@/lib/supabase/server';
import {z} from 'zod';
import {db,guard,ApiError} from '@/lib/tempo-server';
import {notificationState,notificationConfig} from '@/lib/notification-server';
import {allowedPushEndpoint} from '@/lib/notification-domain';
export async function GET(req:Request){return guard(req,u=>notificationState(u.userId));}
const subscription=z.object({endpoint:z.string().url().max(3000).refine(allowedPushEndpoint),expirationTime:z.number().nullable().optional(),keys:z.object({p256dh:z.string().regex(/^[A-Za-z0-9_-]{87}$/),auth:z.string().regex(/^[A-Za-z0-9_-]{22}$/)})});
export async function POST(req:Request){return guard(req,async u=>{const input=z.object({channel:z.enum(['push','email']),enabled:z.boolean(),subscription:subscription.optional()}).parse(await req.json());const conf=notificationConfig();
 if(input.enabled&&!(input.channel==='push'?conf.pushReady:conf.emailReady))throw new ApiError(503,'Ces rappels nécessitent encore une configuration serveur.');
 if(input.channel==='email'&&input.enabled&&!u.userId.startsWith('supabase:'))throw new ApiError(403,'Une adresse confirmée dans votre compte Tymio est nécessaire.');
 await db().prepare('INSERT OR IGNORE INTO notification_preferences(user_id) VALUES(?)').bind(u.userId).run();
 if(input.channel==='email'){if(input.enabled){const {data:{user}}=await (await supabaseServer()).auth.getUser();if(!user?.email_confirmed_at)throw new ApiError(403,'Confirmez votre adresse e-mail avant d’activer les rappels.');}if(input.enabled&&!u.email)throw new ApiError(400,'Adresse e-mail confirmée nécessaire.');await db().prepare('UPDATE notification_preferences SET email=?,email_enabled=? WHERE user_id=?').bind(input.enabled?u.email:null,input.enabled?1:0,u.userId).run();}
 else{if(input.enabled){if(!input.subscription)throw new ApiError(400,'Abonnement aux notifications absent.');const existing=await db().prepare('SELECT user_id FROM push_subscriptions WHERE endpoint=?').bind(input.subscription.endpoint).first<{user_id:string}>();if(existing&&existing.user_id!==u.userId)throw new ApiError(409,'Désactivez les notifications du précédent compte sur cet appareil.');await db().prepare('INSERT INTO push_subscriptions(id,user_id,endpoint,subscription) VALUES(?,?,?,?) ON CONFLICT(endpoint) DO UPDATE SET subscription=excluded.subscription WHERE push_subscriptions.user_id=excluded.user_id').bind(crypto.randomUUID(),u.userId,input.subscription.endpoint,JSON.stringify(input.subscription)).run();}else await db().prepare('DELETE FROM push_subscriptions WHERE user_id=?').bind(u.userId).run();await db().prepare('UPDATE notification_preferences SET push_enabled=? WHERE user_id=?').bind(input.enabled?1:0,u.userId).run();}
 return notificationState(u.userId);
 });}
