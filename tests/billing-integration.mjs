import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const sql=new DatabaseSync(':memory:');
sql.exec(readFileSync('drizzle/0004_public_frank_castle.sql','utf8').replaceAll('--> statement-breakpoint',''));
sql.exec('CREATE TABLE plan_entitlements(user_id TEXT PRIMARY KEY,plan TEXT,status TEXT,expires TEXT,source TEXT);');
const wrap=(query,params=[])=>({bind(...p){return wrap(query,p);},async first(){return sql.prepare(query).get(...params)||null;},async all(){return {results:sql.prepare(query).all(...params)};},async run(){return {meta:{changes:Number(sql.prepare(query).run(...params).changes)}};}});
const database={prepare:wrap,async batch(statements){sql.exec('BEGIN');try{const results=[];for(const s of statements)results.push(await s.run());sql.exec('COMMIT');return results;}catch(e){sql.exec('ROLLBACK');throw e;}}};
globalThis.tymioBillingFixture={db:database,env:{STRIPE_SECRET_KEY:'sk_test_fixture_only',STRIPE_WEBHOOK_SECRET:'whsec_fixture_only',STRIPE_PRICE_PREMIUM_MONTHLY:'price_month',STRIPE_PRICE_PREMIUM_ANNUAL:'price_year',STRIPE_PRICE_PRO_MONTHLY:'price_pro_month',STRIPE_PRICE_PRO_ANNUAL:'price_pro_year',STRIPE_LEGACY_PRO_PRICE_IDS:'price_old_pro,price_old_pro_year',TYMIO_SITE_ORIGIN:'https://tymio.example',TYMIO_BILLING_ENABLED:'true',TYMIO_AUTH_PROVIDER:'supabase'}};
await build({entryPoints:['lib/billing-server.ts'],outfile:'work/tests/billing-integration-runtime.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'isolated-fixtures',setup(b){b.onResolve({filter:/^@supabase\/supabase-js$/},()=>({path:'pg',namespace:'fixture'}));b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'fixture'}));b.onResolve({filter:/^\.\.?\/tempo-server$/},()=>({path:'db',namespace:'fixture'}));b.onResolve({filter:/^\.\/supabase\/server$/},()=>({path:'auth',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({contents:path==='pg'?'export const createClient=()=>globalThis.tymioBillingFixture.pg;':path==='env'?'export const env=globalThis.tymioBillingFixture.env;':path==='auth'?'export const authConfig=()=>({ready:true,enabled:globalThis.tymioBillingFixture.env.TYMIO_AUTH_PROVIDER==="supabase"});':'export const db=()=>globalThis.tymioBillingFixture.db;export class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}',loader:'js'}));}}]});
const billing=await import('../work/tests/billing-integration-runtime.mjs');const realFetch=globalThis.fetch;let subscriptions=[],calls=0,customers=0,checkouts=0,taxBehavior='inclusive',expectedTrial='7',expectedPrice='price_pro_month',expectedPlan='pro',openSessions=[],expiredSessions=[];
globalThis.fetch=async(url,options={})=>{calls++;const u=new URL(url);assert.equal(u.origin,'https://api.stripe.com');assert.match(options.headers.Authorization,/sk_test_fixture_only/);let body;const priceId=u.pathname.match(/^\/v1\/prices\/(price_pro_month|price_pro_year)$/)?.[1];
if(priceId){
 const annual=priceId==='price_pro_year';
 body={id:priceId,active:true,livemode:false,type:'recurring',currency:'eur',unit_amount:annual?7999:799,billing_scheme:'per_unit',tax_behavior:taxBehavior,recurring:{interval:annual?'year':'month',interval_count:1,usage_type:'licensed'}};
}else if(u.pathname==='/v1/subscriptions')body={data:subscriptions,has_more:false};else if(u.pathname==='/v1/customers'){customers++;body={id:'cus_a'};}else if(u.pathname==='/v1/checkout/sessions'&&options.method==='GET')body={data:openSessions};else if(u.pathname==='/v1/checkout/sessions'){checkouts++;const form=new URLSearchParams(options.body);assert.equal(form.get('client_reference_id'),'supabase:aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa');assert.equal(form.get('line_items[0][price]'),expectedPrice);assert.equal(form.get('metadata[tymio_plan]'),expectedPlan);assert.equal(form.get('metadata[tymio_price_id]'),expectedPrice);assert.equal(form.get('subscription_data[metadata][tymio_plan]'),expectedPlan);assert.equal(form.get('subscription_data[trial_period_days]'),expectedTrial);assert.equal(form.get('payment_method_collection'),'always');body={url:'https://checkout.stripe.com/test-fixture'};}else if(u.pathname.endsWith('/expire')){expiredSessions.push(u.pathname.split('/')[4]);body={};}else throw new Error('Unexpected external action '+u.pathname);return Response.json(body);};
try{
 const user={userId:'supabase:aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa',email:'fixture@example.invalid'};
 assert.equal((await billing.billingAccess(user.userId)).paid,false);
 await assert.rejects(()=>billing.requireProductAccess(user.userId),e=>e.status===402);
 assert.equal((await billing.billingState(user.userId)).plans.some(p=>p.monthlyCents===0),true);
 assert.equal((await billing.startCheckout(user,'month')).url,'https://checkout.stripe.com/test-fixture');assert.equal(customers,1);assert.equal(checkouts,1);
 const now=Math.floor(Date.now()/1000),subscription={id:'sub_a',customer:'cus_a',status:'trialing',created:now,items:{data:[{current_period_end:now+7*86400,price:{id:'price_month',currency:'eur',unit_amount:899,recurring:{interval:'month',interval_count:1}}}]}};
 subscriptions=[subscription];const event=(id,type='customer.subscription.updated')=>({id,type,created:now,livemode:false,data:{object:{customer:'cus_a'}}});
 await billing.processBillingEvent(event('evt_trial'));await billing.requireProductAccess(user.userId);assert.equal((await billing.billingAccess(user.userId)).paid,true);assert.equal((await billing.billingAccess('supabase:bbbbbbbb-bbbb-4bbb-bbbb-bbbbbbbbbbbb')).paid,false);
 const before=calls;assert.equal((await billing.processBillingEvent(event('evt_trial'))).duplicate,true);assert.equal(calls,before);
 subscription.status='past_due';await billing.processBillingEvent(event('evt_failed','invoice.payment_failed'));assert.equal((await billing.billingAccess(user.userId)).paid,false);
 subscription.status='active';subscription.cancel_at_period_end=true;await billing.processBillingEvent(event('evt_recovered','invoice.paid'));assert.equal((await billing.billingAccess(user.userId)).paid,true);
 // Out-of-order event payload says canceled; current Stripe state still active.
 await billing.processBillingEvent({...event('evt_old','customer.subscription.deleted'),data:{object:{customer:'cus_a',status:'canceled'}}});assert.equal((await billing.billingAccess(user.userId)).paid,true);
 subscription.status='canceled';await billing.processBillingEvent(event('evt_end','customer.subscription.deleted'));assert.equal((await billing.billingAccess(user.userId)).paid,false);
 await assert.rejects(()=>billing.processBillingEvent({...event('evt_wrong_mode'),livemode:true}),e=>e.status===400);
 const ignored=await billing.processBillingEvent({...event('evt_foreign'),data:{object:{customer:'cus_foreign'}}});assert.equal(ignored.ignored,true);
 assert.equal(sql.prepare('SELECT trial_used FROM billing_customers').get().trial_used,1);
 expectedTrial=null;expectedPrice='price_pro_year';await billing.startCheckout(user,'year');assert.equal(checkouts,2);

 const fixtureEnv=globalThis.tymioBillingFixture.env;
 assert.deepEqual((await billing.billingState(user.userId)).availablePlans,{premium:false,pro:true});
 assert.equal((await billing.billingState(user.userId)).plans.length,2);
 assert.equal(billing.billingConfig().prices.price_old_pro,'pro');
 assert.equal(billing.billingConfig().prices.price_month,'premium');
 await assert.rejects(()=>billing.startCheckout(user,'month','premium'),e=>e.status===409);
 taxBehavior='exclusive';
 await assert.rejects(()=>billing.startCheckout(user,'month','pro'),e=>e.status===503);
 taxBehavior='inclusive';
 delete fixtureEnv.STRIPE_PRICE_PRO_MONTHLY;const beforeMissing=calls;
 await assert.rejects(()=>billing.startCheckout(user,'month','pro'),e=>e.status===503);
 assert.equal(calls,beforeMissing,'missing Pro price must never call Stripe or fall back to Premium');
 const unavailableMonth=await billing.billingState(user.userId);
 assert.equal(unavailableMonth.priceChecks.month.available,false);
 assert.equal(unavailableMonth.priceChecks.year.available,true);
 fixtureEnv.STRIPE_PRICE_PRO_MONTHLY='price_pro_month';
 delete fixtureEnv.STRIPE_PRICE_PREMIUM_MONTHLY;
 assert.deepEqual((await billing.billingState(user.userId)).availablePlans,{premium:false,pro:true});
 fixtureEnv.STRIPE_PRICE_PREMIUM_MONTHLY='price_month';
 expectedPlan='pro';expectedPrice='price_pro_month';
 openSessions=[{id:'cs_premium',url:'https://checkout.stripe.com/wrong-premium',metadata:{tymio_plan:'premium',tymio_interval:'month',tymio_price_id:'price_month'}}];
 await billing.startCheckout(user,'month','pro');assert.equal(checkouts,3);assert.deepEqual(expiredSessions,['cs_premium']);
 expectedPrice='price_pro_year';openSessions=[{id:'cs_legacy',url:'https://checkout.stripe.com/legacy',metadata:{tymio_interval:'year'}}];
 await billing.startCheckout(user,'year','pro');assert.equal(checkouts,4);assert.equal(expiredSessions.at(-1),'cs_legacy');
 openSessions=[{id:'cs_pro_exact',url:'https://checkout.stripe.com/pro-reused',metadata:{tymio_plan:'pro',tymio_interval:'year',tymio_price_id:'price_pro_year',tymio_offer_version:'2026-11-pro-1',tymio_trial_days:'0',tymio_tax_behavior:'inclusive',tymio_automatic_tax:'false'}}];
 assert.equal((await billing.startCheckout(user,'year','pro')).url,'https://checkout.stripe.com/pro-reused');assert.equal(checkouts,4,'exact matching session is reused');
 openSessions=[{id:'cs_pro_old_price',url:'https://checkout.stripe.com/wrong-price',metadata:{tymio_plan:'pro',tymio_interval:'year',tymio_price_id:'price_old_pro'}}];
 await billing.startCheckout(user,'year','pro');assert.equal(checkouts,5);assert.equal(expiredSessions.at(-1),'cs_pro_old_price');openSessions=[];
 subscription.status='active';
 for(const {id,interval,cents} of [
  {id:'price_old_pro',interval:'month',cents:899},
  {id:'price_old_pro_year',interval:'year',cents:8999},
 ]){
  subscription.items.data[0].price={id,currency:'eur',unit_amount:cents,recurring:{interval,interval_count:1}};
  await billing.processBillingEvent(event('evt_legacy_pro_renewal_'+interval,'invoice.paid'));
  assert.equal((await billing.billingAccess(user.userId)).plan,'pro');
  assert.equal(sql.prepare('SELECT monthly_cents FROM billing_subscriptions WHERE id=?').get(subscription.id).monthly_cents,Math.round(cents/(interval==='year'?12:1)));
 }
 subscription.items.data[0].price={id:'price_pro_year',currency:'eur',unit_amount:7999,recurring:{interval:'year',interval_count:1}};
 await billing.processBillingEvent(event('evt_pro_active'));assert.equal((await billing.billingAccess(user.userId)).plan,'pro');assert.equal((await billing.billingAccess(user.userId)).paid,true);
 const beforeDuplicate=checkouts;await assert.rejects(()=>billing.startCheckout(user,'month','pro'),e=>e.status===409);assert.equal(checkouts,beforeDuplicate,'active subscription prevents double subscription');
 subscription.status='canceled';subscription.items.data[0].price={id:'price_month',currency:'eur',unit_amount:899,recurring:{interval:'month',interval_count:1}};
 await billing.processBillingEvent(event('evt_pro_end'));
 sql.prepare("UPDATE plan_entitlements SET status='trialing',expires=? WHERE user_id=?").run(new Date(Date.now()-1000).toISOString(),user.userId);await assert.rejects(()=>billing.requireProductAccess(user.userId),e=>e.status===402);
 globalThis.tymioBillingFixture.env.TYMIO_AUTH_PROVIDER='';await assert.rejects(()=>billing.requireProductAccess(user.userId),e=>e.status===402);globalThis.tymioBillingFixture.env.TYMIO_PRO_PILOT_USER_ID=user.userId;await billing.requireProductAccess(user.userId);
 globalThis.tymioBillingFixture.env.TYMIO_COMMERCIAL_OPEN='true';await assert.rejects(()=>billing.requireProductAccess(user.userId),e=>e.status===402);
 globalThis.tymioBillingFixture.env.TYMIO_DATA_PROVIDER='supabase';
 globalThis.tymioBillingFixture.env.TYMIO_AUTH_PROVIDER='supabase';
 globalThis.tymioBillingFixture.env.SUPABASE_URL='https://fixture.supabase.co';
 globalThis.tymioBillingFixture.env.SUPABASE_SECRET_KEY='fixture_server_only';
 let pgRow=null,pgFail=false;
 globalThis.tymioBillingFixture.pg={from(table){assert.equal(table,'tymio_subscriptions');return {select(){return this},eq(key,value){assert.equal(key,'user_id');assert.equal(value,user.userId.slice(9));return this},async maybeSingle(){return {data:pgRow,error:pgFail?{message:'simulated unavailable'}:null}},async upsert(row){if(pgFail)return {error:{message:'simulated unavailable'}};pgRow=row;return {error:null}}}}};
 subscription.status='active';subscriptions=[subscription];
 await billing.processBillingEvent(event('evt_pg_active'));
 assert.equal(pgRow.plan,'premium');assert.equal((await billing.billingAccess(user.userId)).paid,true);
 subscription.status='canceled';await billing.processBillingEvent(event('evt_pg_canceled'));
 assert.equal((await billing.billingAccess(user.userId)).paid,false);
 pgFail=true;await assert.rejects(()=>billing.processBillingEvent(event('evt_pg_retry')),e=>e.status===503);
 assert.equal(sql.prepare('SELECT count(*) n FROM billing_events WHERE id=?').get('evt_pg_retry').n,0);
 pgFail=false;await billing.processBillingEvent(event('evt_pg_retry'));
 assert.equal(sql.prepare('SELECT count(*) n FROM billing_events WHERE id=?').get('evt_pg_retry').n,1);
 console.log('Stripe intégration simulée : prix Pro TTC validés et anciens contrats reconnus, sessions isolées par offre/période/prix, tarif Pro manquant bloqué, droits Pro, Checkout, essai, signature testée séparément, droits isolés, retry idempotent, paiement échoué/rétabli, annulation différée/finale, événements désordonnés et mode incompatible validés. Aucun appel réseau réel.');
}finally{globalThis.fetch=realFetch;sql.close();delete globalThis.tymioBillingFixture;}
