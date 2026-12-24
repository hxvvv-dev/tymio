import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {build} from 'esbuild';
await build({entryPoints:['lib/billing-domain.ts'],outdir:'work/tests',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'}});
const {verifyStripeSignature,subscriptionSnapshot,hasPaidAccess,chooseSubscription}=await import('../work/tests/billing-domain.mjs');
const now=1800000000,secret='whsec_fixture_only',body='{"id":"evt_fixture","type":"invoice.paid"}';
const signature=(at=now,payload=body)=>`t=${at},v1=${createHmac('sha256',secret).update(`${at}.${payload}`).digest('hex')}`;
test('Stripe: raw-body signature, replay age, future time and malformed headers',async()=>{
 assert.equal(await verifyStripeSignature(body,signature(),secret,now),true);
 assert.equal(await verifyStripeSignature(body+' ',signature(),secret,now),false);
 assert.equal(await verifyStripeSignature(body,signature(now-301),secret,now),false);
 assert.equal(await verifyStripeSignature(body,signature(now+301),secret,now),false);
 assert.equal(await verifyStripeSignature(body,signature()+`,t=${now}`,secret,now),false);
 assert.equal(await verifyStripeSignature(body,null,secret,now),false);
 assert.equal(await verifyStripeSignature(body,signature(),'',now),false);
 assert.equal(await verifyStripeSignature(body,`t=${now},v1=${'0'.repeat(64)},`+signature().split(',')[1],secret,now),true);
});
const sub=(patch={})=>({id:'sub_one',customer:'cus_one',status:'active',created:now-100,cancel_at_period_end:false,items:{data:[{current_period_end:now+100,price:{id:'price_month',currency:'eur',unit_amount:899,recurring:{interval:'month',interval_count:1}}}]},...patch});
const snapshot=patch=>subscriptionSnapshot(sub(patch),{price_month:'premium'});
test('Stripe: allowlisted EUR price and one subscription item required',()=>{
 assert.equal(snapshot().plan,'premium');assert.equal(snapshot().monthlyCents,899);
 const foreign=sub();foreign.items.data[0].price.id='price_attacker';assert.equal(subscriptionSnapshot(foreign,{price_month:'premium'}).plan,'free');
 const multi=sub();multi.items.data.push(multi.items.data[0]);assert.equal(subscriptionSnapshot(multi,{price_month:'premium'}).plan,'free');
 const foreignCurrency=sub();foreignCurrency.items.data[0].price.currency='usd';assert.equal(subscriptionSnapshot(foreignCurrency,{price_month:'premium'}).plan,'free');
});
test('Stripe: trial, renewals, past due and expiry control access server-side',()=>{
 assert.equal(hasPaidAccess(snapshot(),now),true);assert.equal(hasPaidAccess(snapshot({status:'trialing'}),now),true);
 for(const status of ['past_due','canceled','unpaid','incomplete','paused'])assert.equal(hasPaidAccess(snapshot({status}),now),false,status);
 assert.equal(hasPaidAccess({...snapshot(),periodEnd:now},now),false);
 assert.equal(hasPaidAccess(snapshot({cancel_at_period_end:true}),now),true,'cancellation keeps current paid period');
});
test('Stripe: old cancellation cannot override another active subscription',()=>{
 const current=snapshot({id:'sub_new'}),old=snapshot({id:'sub_old',status:'canceled',created:now+20});
 assert.equal(chooseSubscription([old,current],now).id,'sub_new');assert.equal(chooseSubscription([current,old],now).id,'sub_new');assert.equal(chooseSubscription([],now),null);
});
test('Stripe: yearly price normalized and legacy period safely supported',()=>{
 const annual=sub({current_period_end:now+100});delete annual.items.data[0].current_period_end;annual.items.data[0].price.recurring.interval='year';annual.items.data[0].price.unit_amount=8999;
 const s=subscriptionSnapshot(annual,{price_month:'premium'});assert.equal(s.periodEnd,now+100);assert.equal(s.monthlyCents,8999/12);
});

test('Stripe: trial ends at trial_end even when billing period extends later',()=>{
 const trial=snapshot({status:'trialing',trial_end:now-1});
 assert.equal(hasPaidAccess(trial,now),false);
});
