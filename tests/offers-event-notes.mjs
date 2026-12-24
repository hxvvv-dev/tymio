import {test} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
const sql=new DatabaseSync(':memory:');for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+file,'utf8'));
const wrap=(query,args=[])=>({bind(...p){return wrap(query,p)},async first(){return sql.prepare(query).get(...args)||null},async all(){return {results:sql.prepare(query).all(...args)}},async run(){return {meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}});
const now=Math.floor(Date.now()/60000)*60000;const event={id:'meeting',calendarId:'shared',kind:'event',title:'Réunion',start:new Date(now-3600000).toISOString(),end:new Date(now-60000).toISOString(),repeat:'none',status:'todo',assigneeIds:[],timezone:'Europe/Paris',reminder:15};
globalThis.noteFixture={userId:'alice',items:[event],db:{prepare:wrap}};
await build({entryPoints:{notes:'app/api/event-notes/route.ts',enterprise:'app/api/enterprise/route.ts',domain:'lib/event-notes-domain.ts',pricing:'lib/enterprise-pricing.ts',authReturn:'lib/auth-return.ts'},outdir:'work/tests/offers',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'},plugins:[{name:'fixture',setup(b){b.onResolve({filter:/(^@\/lib\/tempo-server$|^\.\/tempo-server$)/},()=>({path:'server',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({loader:'js',contents:`export class ApiError extends Error {constructor(status,message){super(message);this.status=status;}};export const db=()=>globalThis.noteFixture.db;export const userItems=async()=>globalThis.noteFixture.items;export async function guard(req,fn){try{return Response.json(await fn({userId:globalThis.noteFixture.userId}));}catch(e){return Response.json({error:e.message},{status:e.status||400});}}`}));}}]});
const notes=await import('../work/tests/offers/notes.mjs'),enterprise=await import('../work/tests/offers/enterprise.mjs'),{enterpriseQuote}=await import('../work/tests/offers/pricing.mjs'),{endedAppointments,noteOccurrence}=await import('../work/tests/offers/domain.mjs');
const get=(q='')=>notes.GET(new Request('https://tymio.test/api/event-notes'+q));const post=b=>notes.POST(new Request('https://tymio.test/api/event-notes',{method:'POST',body:JSON.stringify(b)}));
test('Business quotes the monthly or annual workspace rate independent of employee count',()=>{
 for(const n of [0,-1,2.5,1001,Infinity,NaN])assert.throws(()=>enterpriseQuote(n));
 for(const n of [1,2,10,50,1000]){
  assert.equal(enterpriseQuote(n).interval,'month');
  assert.equal(enterpriseQuote(n).totalCents,1499);
  assert.equal(enterpriseQuote(n,'year').interval,'year');
  assert.equal(enterpriseQuote(n,'year').totalCents,14999);
 }
});
test('Only ended appointments assigned to this user are eligible',()=>{assert.equal(endedAppointments([event], 'alice',now).length,1);assert.equal(endedAppointments([{...event,end:new Date(now+5000).toISOString()}],'alice',now).length,0);assert.equal(endedAppointments([{...event,kind:'task'}],'alice',now).length,0);assert.equal(endedAppointments([{...event,assigneeIds:['bob']}],'alice',now).length,0);assert.equal(noteOccurrence([event],event.id,new Date(now).toISOString(),now),null);const series={...event,repeat:'daily',exceptions:[event.start]};assert.equal(endedAppointments([series],'alice',now).length,0);});
test('Private notes, dismissal, version conflict, revocation, and preferences',async()=>{assert.equal((await (await get()).json()).pending.length,1);const key={id:event.id,start:event.start};assert.equal((await post({action:'save',...key,text:'Privé Alice',version:0})).status,200);assert.equal((await (await get()).json()).pending.length,0);assert.equal((await post({action:'save',...key,text:'Conflit',version:0})).status,409);const q='?'+new URLSearchParams(key);assert.equal((await (await get(q)).json()).text,'Privé Alice');globalThis.noteFixture.userId='bob';assert.equal((await (await get(q)).json()).text,'');assert.equal((await post({action:'dismiss',...key})).status,200);assert.equal((await post({action:'save',...key,text:'Privé Bob',version:0})).status,200);globalThis.noteFixture.userId='alice';assert.equal((await (await get(q)).json()).text,'Privé Alice');assert.equal((await post({action:'save',...key,text:'Révisé',version:1})).status,200);await post({action:'preference',enabled:false});assert.equal((await (await get()).json()).enabled,false);globalThis.noteFixture.items=[];assert.equal((await get(q)).status,404);assert.equal((await post({action:'save',...key,text:'Interdit',version:2})).status,404);globalThis.noteFixture.items=[event];});
test('Saved Business configurations stay private and respect their billing interval',async()=>{
 const url='https://tymio.test/api/enterprise';
 const request=body=>new Request(url,{method:'POST',body:JSON.stringify(body)});
 assert.equal((await enterprise.POST(request({seats:12,interval:'month',totalCents:1}))).status,400);
 assert.equal((await enterprise.POST(request({seats:12,interval:'month'}))).status,200);
 assert.equal((await (await enterprise.GET(new Request(url))).json()).configuration.totalCents,1499);
 const saved=await enterprise.POST(request({seats:12,interval:'year'}));
 assert.equal(saved.status,200);
 assert.equal((await saved.json()).configuration.totalCents,14999);
 globalThis.noteFixture.userId='bob';
 assert.equal((await (await enterprise.GET(new Request(url))).json()).configuration,null);
 globalThis.noteFixture.userId='alice';
 const result=await (await enterprise.GET(new Request(url))).json();
 assert.deepEqual(result.configuration,enterpriseQuote(12,'year'));
 assert.equal(result.checkoutAvailable,false);
});

const {authReturnPath}=await import('../work/tests/offers/authReturn.mjs');
test('Enterprise selection survives auth only through approved local destinations',()=>{assert.equal(authReturnPath('/entreprise?seats=50&interval=year'),'/entreprise?seats=50&interval=year');for(const path of ['https://example.com','//example.com','/entreprise?seats=1&interval=year','/entreprise?seats=1001&interval=month','/entreprise?seats=50&interval=year&redirect=https://example.com'])assert.equal(authReturnPath(path),'/');assert.equal(authReturnPath('/connexion?mode=password'),'/connexion?mode=password');});
