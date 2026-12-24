import assert from 'node:assert/strict';
import {build} from 'esbuild';
const calls=[];globalThis.tymioBillingRouteFixture={calls};
await build({entryPoints:['app/api/billing/route.ts'],outfile:'work/tests/billing-route-runtime.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'route-fixtures',setup(b){b.onResolve({filter:/^@\/lib\/(tempo-server|billing-server)$/},args=>({path:args.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({contents:path.endsWith('tempo-server')?`export class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}export async function guard(request,fn){try{return Response.json(await fn({userId:'verified-session-user'}));}catch(e){return Response.json({error:e.message},{status:e.status||500});}}`:`export const billingState=async()=>({});export const startPortal=async()=>({});export async function startCheckout(user,interval,plan){globalThis.tymioBillingRouteFixture.calls.push({userId:user.userId,interval,plan});return {url:'https://checkout.stripe.com/fixture'};}`,loader:'js'}));}}]});
const {POST}=await import('../work/tests/billing-route-runtime.mjs');
const request=body=>new Request('https://tymio.example/api/billing',{method:'POST',headers:{origin:'https://tymio.example','content-type':'application/json'},body:JSON.stringify(body)});
try{
 for(const plan of ['pro',undefined]){
  const response=await POST(request({action:'checkout',interval:'month',plan,userId:'attacker',priceId:'price_injected'}));assert.equal(response.status,200);assert.deepEqual(calls.at(-1),{userId:'verified-session-user',interval:'month',plan:'pro'});
 }
 assert.equal((await POST(request({action:'checkout',interval:'month',plan:'premium'}))).status,409);
 for(const plan of ['free','invalid','Pro','',null,{},[]]){const response=await POST(request({action:'checkout',interval:'month',plan}));assert.equal(response.status,400);}
 assert.equal((await POST(request(null))).status,400);assert.equal((await POST(request({action:'checkout',interval:'invalid',plan:'pro'}))).status,400);assert.equal(calls.length,2,'invalid plan cannot reach Checkout');
 const wrongOrigin=new Request('https://tymio.example/api/billing',{method:'POST',headers:{origin:'https://attacker.invalid'},body:JSON.stringify({action:'checkout',interval:'month',plan:'pro'})});assert.equal((await POST(wrongOrigin)).status,403);
 console.log('Billing route: plan explicit/default, unknown plans rejected, session user preserved, origin checked. No network call.');
}finally{delete globalThis.tymioBillingRouteFixture;}
