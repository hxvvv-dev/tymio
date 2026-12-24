import {ApiError} from '@/lib/tempo-server';
import {billingConfig,processBillingEvent,type BillingEvent} from '@/lib/billing-server';
import {verifyStripeSignature} from '@/lib/billing-domain';
import {readLimitedRequestText} from '@/lib/request-body';
export async function POST(request:Request){
 const headers={'Cache-Control':'no-store'};
 try{
  const config=billingConfig();if(!config.webhookSecret)throw new ApiError(503,'Webhook non configuré.');
  const raw=await readLimitedRequestText(request,1024*1024);
  if(!await verifyStripeSignature(raw,request.headers.get('stripe-signature'),config.webhookSecret))throw new ApiError(400,'Signature invalide.');
  let event:BillingEvent;try{event=JSON.parse(raw);}catch{throw new ApiError(400,'Événement invalide.');}
  if(!event||typeof event.id!=='string'||!event.id.startsWith('evt_')||typeof event.type!=='string'||!Number.isSafeInteger(event.created)||typeof event.livemode!=='boolean'||!event.data?.object)throw new ApiError(400,'Événement invalide.');
  return Response.json(await processBillingEvent(event),{headers});
 }catch(e){if(!(e instanceof ApiError))console.error('Tymio billing webhook failed');return Response.json({error:e instanceof ApiError?e.message:'Synchronisation indisponible, réessayez.'},{status:e instanceof ApiError?e.status:503,headers});}
}
