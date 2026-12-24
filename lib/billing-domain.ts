export type BillingPlan='free'|'premium'|'pro';
export type CheckoutPrice={id:string;active:boolean;livemode:boolean;type:string;currency:string;unit_amount:number|null;billing_scheme?:string;custom_unit_amount?:unknown;transform_quantity?:unknown;tax_behavior?:string|null;recurring?:{interval:string;interval_count:number;usage_type?:string}};
export function validCheckoutPrice(price:CheckoutPrice,expected:{id:string;cents:number;interval:'month'|'year';testMode:boolean}){
 return price.id===expected.id&&price.active===true&&price.livemode===!expected.testMode&&price.type==='recurring'&&price.currency==='eur'&&price.unit_amount===expected.cents&&price.billing_scheme==='per_unit'&&!price.custom_unit_amount&&!price.transform_quantity&&price.recurring?.interval===expected.interval&&price.recurring.interval_count===1&&price.recurring.usage_type==='licensed'&&price.tax_behavior==='inclusive';
}
export type StripeSubscription={id:string;customer:string|{id:string};status:string;created:number;cancel_at_period_end?:boolean;current_period_end?:number;trial_end?:number;latest_invoice?:string|{id:string}|null;items:{data:Array<{current_period_end?:number;price:{id:string;currency:string;unit_amount:number|null;recurring?:{interval:string;interval_count:number}}}>}};
export type SubscriptionSnapshot={id:string;customerId:string;status:string;plan:BillingPlan;interval:string;periodEnd:number;cancelAtPeriodEnd:boolean;created:number;monthlyCents:number};
export function stripeId(value:unknown):string|null{return typeof value==='string'?value:value&&typeof value==='object'&&'id' in value&&typeof value.id==='string'?value.id:null;}
export function subscriptionSnapshot(s:StripeSubscription,prices:Record<string,BillingPlan>):SubscriptionSnapshot{
 const items=s.items?.data||[],item=items.length===1?items[0]:undefined,price=item?.price;
 const plan=price&&price.currency==='eur'&&price.recurring?.interval_count===1&&(price.recurring.interval==='month'||price.recurring.interval==='year')?prices[price.id]||'free':'free';
 const billingEnd=item?.current_period_end??s.current_period_end??0;
 const periodEnd=s.status==='trialing'&&s.trial_end?Math.min(billingEnd||s.trial_end,s.trial_end):billingEnd;
 return {id:s.id,customerId:stripeId(s.customer)||'',status:s.status,plan,interval:price?.recurring?.interval||'',periodEnd:Number.isFinite(periodEnd)?periodEnd:0,cancelAtPeriodEnd:!!s.cancel_at_period_end,created:s.created,monthlyCents:plan==='free'||!price?.unit_amount?0:price.recurring?.interval==='year'?price.unit_amount/12:price.unit_amount};
}
export function hasPaidAccess(s:Pick<SubscriptionSnapshot,'plan'|'status'|'periodEnd'>,now=Math.floor(Date.now()/1000)){return s.plan!=='free'&&(s.status==='active'||s.status==='trialing')&&s.periodEnd>now;}
export function chooseSubscription(subscriptions:SubscriptionSnapshot[],now=Math.floor(Date.now()/1000)){
 return [...subscriptions].sort((a,b)=>Number(hasPaidAccess(b,now))-Number(hasPaidAccess(a,now))||b.created-a.created||b.id.localeCompare(a.id))[0]||null;
}
// Verify the exact bytes before JSON parsing. Multiple v1 values support secret rotation.
export async function verifyStripeSignature(raw:string,header:string|null,secret:string,now=Math.floor(Date.now()/1000)){
 if(!header||!secret)return false;const fields=header.split(',').map(x=>x.trim().split('='));const times=fields.filter(([k])=>k==='t');if(times.length!==1||!/^\d+$/.test(times[0][1]))return false;
 const timestamp=Number(times[0][1]);if(!Number.isSafeInteger(timestamp)||Math.abs(now-timestamp)>300)return false;
 const signatures=fields.filter(([k,v])=>k==='v1'&&/^[0-9a-f]{64}$/i.test(v)).map(([,v])=>Uint8Array.from(v.match(/../g)!,x=>parseInt(x,16)));
 const encoder=new TextEncoder(),key=await crypto.subtle.importKey('raw',encoder.encode(secret),{name:'HMAC',hash:'SHA-256'},false,['verify']);
 for(const signature of signatures)if(await crypto.subtle.verify('HMAC',key,signature,encoder.encode(`${timestamp}.${raw}`)))return true;return false;
}
