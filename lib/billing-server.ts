import {postgresRuntime,supabaseService,supabaseUserId} from './supabase/service';
import {env} from 'cloudflare:workers';
import {ApiError,db} from './tempo-server';
import {authConfig} from './supabase/server';
import {saasPlans} from './saas-plans';
import {pilotTrialDays} from './pilot-config';
import {chooseSubscription,hasPaidAccess,subscriptionSnapshot,validCheckoutPrice,type CheckoutPrice,type StripeSubscription,type BillingPlan,stripeId} from './billing-domain';
const variables=()=>env as unknown as Record<string,string|undefined>;
export function billingConfig(){
 const v=variables(),origin=v.TYMIO_SITE_ORIGIN||v.TEMPO_SITE_ORIGIN||'',secret=v.STRIPE_SECRET_KEY||'';
 const missing=['STRIPE_SECRET_KEY','STRIPE_WEBHOOK_SECRET'].filter(k=>!v[k]);
 let validOrigin=false;try{const u=new URL(origin);validOrigin=u.protocol==='https:'&&u.origin===origin;}catch{}
 if(!validOrigin)missing.push('TYMIO_SITE_ORIGIN');if(!authConfig().ready)missing.push('TYMIO_AUTH_PROVIDER=supabase');
 if(postgresRuntime()&&!v.SUPABASE_SECRET_KEY)missing.push('SUPABASE_SECRET_KEY');
 if(v.TYMIO_BILLING_ENABLED!=='true')missing.push('TYMIO_BILLING_ENABLED=true');
 const testMode=secret.startsWith('sk_test_')||secret.startsWith('rk_test_');
 if(secret&&!/^(sk|rk)_(test|live)_/.test(secret))missing.push('STRIPE_SECRET_KEY valide');
 if(!testMode&&v.TYMIO_COMMERCIAL_OPEN!=='true')missing.push('TYMIO_COMMERCIAL_OPEN=true après validation');
 const prices:Record<string,BillingPlan>={};
 const proMonthlyPrice=v.STRIPE_PRICE_PRO_MONTHLY||'',proAnnualPrice=v.STRIPE_PRICE_PRO_ANNUAL||'';
 const legacyProPrices=(v.STRIPE_LEGACY_PRO_PRICE_IDS||'').split(',').map(id=>id.trim()).filter(id=>id.startsWith('price_'));
 for(const id of [proMonthlyPrice,proAnnualPrice,...legacyProPrices]){
  if(id)prices[id]='pro';
 }
 // Grandfathered Premium contracts remain valid through renewals and webhooks.
 for(const id of [v.STRIPE_PRICE_PREMIUM_MONTHLY,v.STRIPE_PRICE_PREMIUM_ANNUAL]){
  if(id)prices[id]='premium';
 }
 return {ready:missing.length===0,missing,testMode,origin,prices,secret,webhookSecret:v.STRIPE_WEBHOOK_SECRET||'',proMonthlyPrice,proAnnualPrice,automaticTax:v.STRIPE_AUTOMATIC_TAX_ENABLED==='true'};
}
export async function billingAccess(userId:string){
 if(postgresRuntime()){const {data,error}=await supabaseService().from('tymio_subscriptions').select('plan,status,period_end').eq('user_id',supabaseUserId(userId)).maybeSingle();if(error)throw new ApiError(503,'Vérification de l’abonnement indisponible.');const paid=!!data&&['premium','pro'].includes(data.plan)&&['active','trialing'].includes(data.status)&&Date.parse(data.period_end)>Date.now();return {plan:(paid?data!.plan:'free') as BillingPlan,paid,mailDocuments:paid,ai:paid,status:data?.status||'inactive',expires:paid?data!.period_end:null};}
 const row=await db().prepare('SELECT plan,status,expires,source FROM plan_entitlements WHERE user_id=?').bind(userId).first<{plan:string;status:string;expires:string;source:string}>();
 const paid=!!row&&row.source==='stripe'&&(row.plan==='premium'||row.plan==='pro')&&(row.status==='active'||row.status==='trialing')&&Date.parse(row.expires)>Date.now();
 const plan:BillingPlan=paid?row!.plan as BillingPlan:'free';return {plan,paid,mailDocuments:paid,ai:paid,status:row?.status||'free',expires:paid?row!.expires:null};
}
async function stripe<T=any>(path:string,body?:Record<string,string>,idempotencyKey?:string):Promise<T>{
 const config=billingConfig();if(!config.secret)throw new ApiError(503,'Stripe : configuration requise.');
 const headers:Record<string,string>={Authorization:`Bearer ${config.secret}`,'Stripe-Version':'2025-06-30.basil'};
 if(body)headers['Content-Type']='application/x-www-form-urlencoded';if(idempotencyKey)headers['Idempotency-Key']=idempotencyKey;
 const response=await fetch('https://api.stripe.com/v1/'+path,{method:body?'POST':'GET',headers,body:body?new URLSearchParams(body):undefined,signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw new ApiError(503,'Stripe est momentanément indisponible. Aucun droit supplémentaire n’a été activé.');return response.json() as Promise<T>;
}
async function locked<T>(userId:string,fn:(token:string)=>Promise<T>):Promise<T>{
 const token=crypto.randomUUID(),now=Date.now();
 const lock=await db().prepare('INSERT INTO billing_locks (user_id,token,expires) VALUES (?,?,?) ON CONFLICT(user_id) DO UPDATE SET token=excluded.token,expires=excluded.expires WHERE billing_locks.expires<?').bind(userId,token,now+180000,now).run();
 if(!lock.meta.changes)throw new ApiError(409,'Une mise à jour de votre abonnement est en cours. Réessayez dans un instant.');
 try{return await fn(token);}finally{await db().prepare('DELETE FROM billing_locks WHERE user_id=? AND token=?').bind(userId,token).run();}
}
async function currentSubscriptions(customerId:string){
 const all:StripeSubscription[]=[];let cursor='';for(let page=0;page<10;page++){
  const q=new URLSearchParams({customer:customerId,status:'all',limit:'100'});if(cursor)q.set('starting_after',cursor);
  const result=await stripe<{data:StripeSubscription[];has_more:boolean}>('subscriptions?'+q);all.push(...result.data);
  if(!result.has_more)return all;cursor=result.data.at(-1)?.id||'';if(!cursor)break;
 }throw new ApiError(503,'La vérification de cet abonnement nécessite une intervention.');
}
type PriceCheck={available:true;taxBehavior:'inclusive';notice:string}|{available:false;taxBehavior:null;notice:string};
async function checkProPrice(config:ReturnType<typeof billingConfig>,interval:'month'|'year'):Promise<PriceCheck>{
 const id=interval==='year'?config.proAnnualPrice:config.proMonthlyPrice;
 if(!config.ready||!id||config.prices[id]!=='pro')return {available:false,taxBehavior:null,notice:'Le tarif Pro sélectionné nécessite une configuration Stripe.'};
 try{
  const price=await stripe<CheckoutPrice>('prices/'+encodeURIComponent(id));
  const cents=interval==='year'?saasPlans.pro.annualCents:saasPlans.pro.monthlyCents;
  if(!validCheckoutPrice(price,{id,cents,interval,testMode:config.testMode}))return {available:false,taxBehavior:null,notice:'Le tarif Stripe doit correspondre au prix TTC et à la période affichés pour Tymio Pro.'};
  return {available:true,taxBehavior:'inclusive',notice:'Taxes incluses.'};
 }catch{return {available:false,taxBehavior:null,notice:'Le tarif Stripe ne peut pas être vérifié pour le moment. Réessayez plus tard.'};}
}
export async function billingState(userId:string){
 const config=billingConfig(),access=await billingAccess(userId),customer=await db().prepare('SELECT trial_used FROM billing_customers WHERE user_id=?').bind(userId).first<{trial_used:number}>();
 const subscription=await db().prepare("SELECT status,plan,interval,period_end,cancel_at_period_end FROM billing_subscriptions WHERE user_id=? ORDER BY CASE WHEN plan IN ('premium','pro') AND status IN ('active','trialing') AND period_end>? THEN 0 ELSE 1 END,created_at DESC,id DESC LIMIT 1").bind(userId,Math.floor(Date.now()/1000)).first();
 const [month,year]=await Promise.all([checkProPrice(config,'month'),checkProPrice(config,'year')]);
 const v=variables();
 return {access,subscription,configured:config.ready,testMode:config.testMode,configurationRequired:config.missing,trialDays:customer?.trial_used||access.paid?0:pilotTrialDays(v,userId),plans:[saasPlans.free,saasPlans.pro],priceChecks:{month,year},availablePlans:{premium:false,pro:saasPlans.pro.newSubscriptions&&(month.available||year.available)},services:{conversationAi:!!v.OPENAI_API_KEY,gmail:!!v.GMAIL_CLIENT_ID&&!!v.GMAIL_CLIENT_SECRET,outlook:!!v.OUTLOOK_CLIENT_ID&&!!v.OUTLOOK_CLIENT_SECRET},canManage:!!customer&&config.ready};
}
const offerVersion='2026-11-pro-1';
export async function startCheckout(user:{userId:string;email?:string},interval:'month'|'year',plan:'premium'|'pro'='pro'){
 if(plan!=='premium'&&plan!=='pro')throw new ApiError(400,'Offre invalide.');
 if(interval!=='month'&&interval!=='year')throw new ApiError(400,'Période invalide.');
 if(plan!=='pro'||!saasPlans.pro.newSubscriptions)throw new ApiError(409,'Les nouvelles souscriptions passent par l’offre Tymio Pro.');
 const config=billingConfig();if(!config.ready)throw new ApiError(503,'Les abonnements Tymio nécessitent encore une configuration.');
 const priceId=interval==='year'?config.proAnnualPrice:config.proMonthlyPrice;
 const priceCheck=await checkProPrice(config,interval);if(!priceCheck.available)throw new ApiError(503,priceCheck.notice);
 return locked(user.userId,async()=>{
  let customer=await db().prepare('SELECT customer_id,trial_used FROM billing_customers WHERE user_id=?').bind(user.userId).first<{customer_id:string;trial_used:number}>();
  if(!customer){const created=await stripe<{id:string}>('customers',{'metadata[tymio_user_id]':user.userId,...(user.email?{email:user.email}:{})},'tymio-customer-'+user.userId);await db().prepare('INSERT INTO billing_customers (user_id,customer_id,trial_used) VALUES (?,?,0)').bind(user.userId,created.id).run();customer={customer_id:created.id,trial_used:0};}
  const subscriptions=await currentSubscriptions(customer.customer_id);
  if(subscriptions.some(s=>!['canceled','incomplete_expired'].includes(s.status)))throw new ApiError(409,'Un abonnement existe déjà. Utilisez « Gérer mon abonnement » pour le modifier.');
  const trial=!customer.trial_used&&subscriptions.length===0,trialDays=trial?pilotTrialDays(variables(),user.userId):0;
  const open=await stripe<{data:Array<{id:string;url:string;metadata?:Record<string,string>}>}>('checkout/sessions?'+new URLSearchParams({customer:customer.customer_id,status:'open',limit:'100'}));
  const reusable=open.data.find(s=>s.metadata?.tymio_plan===plan&&s.metadata.tymio_interval===interval&&s.metadata.tymio_price_id===priceId&&s.metadata.tymio_offer_version===offerVersion&&s.metadata.tymio_trial_days===String(trialDays)&&s.metadata.tymio_tax_behavior===priceCheck.taxBehavior&&s.metadata.tymio_automatic_tax===String(config.automaticTax));
  for(const s of open.data.filter(s=>s.id!==reusable?.id))await stripe(`checkout/sessions/${encodeURIComponent(s.id)}/expire`,{});
  if(reusable)return {url:reusable.url};
  const session=await stripe<{url:string}>('checkout/sessions',{
   mode:'subscription',customer:customer.customer_id,client_reference_id:user.userId,
   'line_items[0][price]':priceId,'line_items[0][quantity]':'1',
   success_url:config.origin+'/abonnement?checkout=success',
   cancel_url:config.origin+'/abonnement?checkout=cancel',
   payment_method_collection:'always',
   'metadata[tymio_interval]':interval,'metadata[tymio_plan]':plan,'metadata[tymio_price_id]':priceId,
   'metadata[tymio_offer_version]':offerVersion,'metadata[tymio_trial_days]':String(trialDays),
   'metadata[tymio_tax_behavior]':priceCheck.taxBehavior,'metadata[tymio_automatic_tax]':String(config.automaticTax),
   'subscription_data[metadata][tymio_plan]':plan,'subscription_data[metadata][tymio_user_id]':user.userId,
   ...(config.automaticTax?{'automatic_tax[enabled]':'true','customer_update[address]':'auto'}:{}),
   ...(trial?{'subscription_data[trial_period_days]':String(trialDays),'subscription_data[trial_settings][end_behavior][missing_payment_method]':'cancel'}:{})
  },'tymio-checkout-'+crypto.randomUUID());
  return {url:session.url};
 });
}
export async function startPortal(userId:string){
 const config=billingConfig();if(!config.ready)throw new ApiError(503,'Le portail d’abonnement nécessite encore une configuration.');
 const customer=await db().prepare('SELECT customer_id FROM billing_customers WHERE user_id=?').bind(userId).first<{customer_id:string}>();if(!customer)throw new ApiError(404,'Aucun abonnement Stripe associé à ce compte.');
 const session=await stripe<{url:string}>('billing_portal/sessions',{customer:customer.customer_id,return_url:config.origin+'/abonnement'});return {url:session.url};
}
export type BillingEvent={id:string;type:string;created:number;livemode:boolean;data:{object:Record<string,unknown>}};
const handled=new Set(['checkout.session.completed','checkout.session.async_payment_succeeded','customer.subscription.created','customer.subscription.updated','customer.subscription.deleted','customer.subscription.paused','customer.subscription.resumed','invoice.paid','invoice.payment_failed','invoice.payment_action_required','invoice.marked_uncollectible','charge.refunded']);
export async function processBillingEvent(event:BillingEvent){
 const config=billingConfig();if(!config.ready)throw new ApiError(503,'Stripe : configuration incomplète.');if(event.livemode===config.testMode)throw new ApiError(400,'Mode Stripe incompatible.');
 if(!handled.has(event.type))return {received:true,ignored:true};
 if(await db().prepare('SELECT id FROM billing_events WHERE id=?').bind(event.id).first())return {received:true,duplicate:true};
 const customerId=stripeId(event.data.object.customer);if(!customerId)return {received:true,ignored:true};
 const customer=await db().prepare('SELECT user_id FROM billing_customers WHERE customer_id=?').bind(customerId).first<{user_id:string}>();
 // Ignore Payment Links or subscriptions which were never attached by our authenticated Checkout.
 if(!customer)return {received:true,ignored:true};
 return locked(customer.user_id,async token=>{
  if(await db().prepare('SELECT id FROM billing_events WHERE id=?').bind(event.id).first())return {received:true,duplicate:true};
  const subscriptions=await currentSubscriptions(customerId),snapshots=subscriptions.map(s=>subscriptionSnapshot(s,config.prices));const selected=chooseSubscription(snapshots),now=Math.floor(Date.now()/1000);
  const lock=await db().prepare('SELECT token,expires FROM billing_locks WHERE user_id=?').bind(customer.user_id).first<{token:string;expires:number}>();if(lock?.token!==token||lock.expires<Date.now()+30000)throw new ApiError(409,'Nouvel essai de synchronisation requis.');
  const statements=snapshots.map(s=>db().prepare('INSERT INTO billing_subscriptions (id,user_id,customer_id,status,plan,interval,period_end,cancel_at_period_end,created_at,updated_at,monthly_cents) VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET status=excluded.status,plan=excluded.plan,interval=excluded.interval,period_end=excluded.period_end,cancel_at_period_end=excluded.cancel_at_period_end,updated_at=excluded.updated_at,monthly_cents=excluded.monthly_cents').bind(s.id,customer.user_id,customerId,s.status,s.plan,s.interval,s.periodEnd,Number(s.cancelAtPeriodEnd),s.created,now,Math.round(s.monthlyCents)));
  const paid=selected&&hasPaidAccess(selected,now);
  if(postgresRuntime()){
   const result=await supabaseService().from('tymio_subscriptions').upsert({user_id:supabaseUserId(customer.user_id),plan:paid?selected.plan:'free',status:selected?.status||'canceled',stripe_customer_id:customerId,stripe_subscription_id:selected?.id||null,period_end:new Date((selected?.periodEnd||now)*1000).toISOString(),cancel_at_period_end:!!selected?.cancelAtPeriodEnd,updated_at:new Date().toISOString()});
   if(result.error)throw new ApiError(503,'Synchronisation des droits indisponible. Stripe réessaiera.');
  }
  statements.push(db().prepare('INSERT INTO plan_entitlements (user_id,plan,status,expires,source) VALUES (?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET plan=excluded.plan,status=excluded.status,expires=excluded.expires,source=excluded.source').bind(customer.user_id,paid?selected.plan:'free',selected?.status||'canceled',new Date((selected?.periodEnd||now)*1000).toISOString(),'stripe'));
  if(subscriptions.length)statements.push(db().prepare('UPDATE billing_customers SET trial_used=1 WHERE user_id=?').bind(customer.user_id));
  statements.push(db().prepare('INSERT INTO billing_events (id,type,created,processed_at) VALUES (?,?,?,?)').bind(event.id,event.type,event.created,now));
  await db().batch(statements);return {received:true};
 });
}
export function isBillingAdmin(userId:string){return (variables().TYMIO_ADMIN_USER_IDS||'').split(',').map(x=>x.trim()).filter(Boolean).includes(userId);}
export async function billingAdmin(userId:string){
 if(!isBillingAdmin(userId))throw new ApiError(403,'Cet espace est réservé aux administrateurs autorisés.');
 const now=Math.floor(Date.now()/1000),count=async(sql:string,...values:unknown[])=>{const row=await db().prepare(sql).bind(...values).first<{value:number}>();return row?.value??0;};
 let [users,premium,pro,trials,mrrCents,documents,storageBytes,mailboxes,processedEvents]=await Promise.all([
  count('SELECT count(*) value FROM profiles'),count("SELECT count(*) value FROM plan_entitlements WHERE plan='premium' AND source='stripe' AND status IN ('active','trialing') AND expires>?",new Date().toISOString()),count("SELECT count(*) value FROM plan_entitlements WHERE plan='pro' AND source='stripe' AND status IN ('active','trialing') AND expires>?",new Date().toISOString()),count("SELECT count(*) value FROM plan_entitlements WHERE source='stripe' AND status='trialing' AND expires>?",new Date().toISOString()),count("SELECT coalesce(sum(monthly_cents),0) value FROM billing_subscriptions WHERE status='active' AND plan IN ('premium','pro') AND period_end>?",now),count('SELECT count(*) value FROM mail_documents WHERE deleted=0'),count('SELECT coalesce(sum(size),0) value FROM (SELECT d.user_id,f.hash,max(f.size) size FROM mail_files f JOIN mail_documents d ON d.id=f.document_id WHERE d.deleted=0 GROUP BY d.user_id,f.hash)'),count('SELECT count(*) value FROM mailboxes WHERE connected=1'),count('SELECT count(*) value FROM billing_events')]);
 if(postgresRuntime()){const r=await supabaseService().rpc('tymio_admin_data_counts');if(r.error)throw new ApiError(503,'Les statistiques sont momentanément indisponibles.');({users,premium,pro,trials,documents,storageBytes}=r.data);}
 const analyzedEmails=await count('SELECT count(*) value FROM mail_seen');const failedSyncs=await count('SELECT count(*) value FROM mailboxes WHERE sync_failures>0 AND connected=1');return {users,free:Math.max(0,users-premium-pro),premium,pro,trials,mrrCents,arrCents:mrrCents*12,documents,storageBytes,mailboxes,processedEvents,newUsers:null,activeUsers:null,churn:null,aiCostCents:null,analyzedEmails,technicalErrors:null,failedSyncs,note:'Les indicateurs non instrumentés sont affichés comme indisponibles. MRR et ARR sont estimés sur les tarifs récurrents hors essais, taxes et remises. Aucun contenu privé n’est exposé.'};
}

// The permanent free offer includes personal and shared calendars. Paid features
// are checked individually; a failed or expired payment never locks the calendar.
export function isProductPilot(userId:string){
 const v=variables();return v.TYMIO_COMMERCIAL_OPEN!=='true'&&(v.TYMIO_PRO_PILOT_USER_ID||v.TEMPO_PRO_PILOT_USER_ID)===userId;
}
// Business checkout is not live. A personal plan or a saved quote never
// grants access. Company membership and roles are still checked separately.
export function hasBusinessAccess(userId:string){
 const v=variables();
 return Boolean(userId) && v.TYMIO_COMMERCIAL_OPEN!=='true'
  && (v.TYMIO_BUSINESS_PILOT_USER_IDS||'').split(',').some(id=>id.trim()===userId);
}
export async function productAccess(userId:string){
 const access=await billingAccess(userId),pilot=isProductPilot(userId);
 const offer=access.paid?access.plan:pilot?'pro':'free';
 const features=saasPlans[offer].features;
 // The optional Postgres runtime still applies its older calendar and task policies.
 const baseAvailable=offer!=='free'||!postgresRuntime();
 return {...access,pilot,...features,business:hasBusinessAccess(userId),tasks:features.tasks&&baseAvailable,professional:features.professional&&baseAvailable};
}
const featureNotices={
 ai:'Mio vocal est inclus dans Tymio Pro.',
 mailDocuments:'Le tri et la sélection des documents sont inclus dans Tymio Pro.',
 tasks:'Les tâches ne sont pas disponibles dans cet espace.',
 professional:'Le calendrier professionnel n’est pas disponible dans cet espace.',
} as const;
export async function requirePlanFeature(userId:string,feature:keyof typeof featureNotices){
 if(!(await productAccess(userId))[feature])throw new ApiError(402,featureNotices[feature]);
}
export async function requirePaidFeature(userId:string,label='Cette fonctionnalité'){
 if(isProductPilot(userId))return;
 if(!(await billingAccess(userId)).paid)throw new ApiError(402,label+' est accessible avec Tymio Pro.');
}
// Kept for callers that require the paid product, never applied to every route.
export const requireProductAccess=requirePaidFeature;
