import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';

const sql=new DatabaseSync(':memory:');
for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+file,'utf8'));
const wrap=(query,args=[])=>({bind(...p){return wrap(query,p)},async first(){return sql.prepare(query).get(...args)||null},async run(){return {meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}});
const free={paid:false,ai:false,tasks:false,mailDocuments:false,voiceNotes:false,status:'free'},paid={paid:true,ai:true,tasks:true,mailDocuments:true,voiceNotes:true,status:'trialing'};
globalThis.onboardingFixture={userId:'alice',access:free,db:{prepare:wrap}};
await build({entryPoints:{route:'app/api/onboarding/route.ts',domain:'lib/onboarding.ts',guide:'lib/onboarding-guide.ts'},outdir:'work/tests/onboarding',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'},plugins:[{name:'fixture',setup(b){
 b.onResolve({filter:/(^@\/lib\/tempo-server$|^\.\/tempo-server$)/},()=>({path:'server',namespace:'fixture'}));
 b.onResolve({filter:/^@\/lib\/billing-server$/},()=>({path:'billing',namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({loader:'js',contents:path==='billing'?'export const productAccess=async()=>globalThis.onboardingFixture.access;':`export class ApiError extends Error {constructor(status,message){super(message);this.status=status;}};export const db=()=>globalThis.onboardingFixture.db;export async function guard(req,fn){try{if(!globalThis.onboardingFixture.userId)throw new ApiError(401,'Non connecté');return Response.json(await fn({userId:globalThis.onboardingFixture.userId}),{headers:{'Cache-Control':'no-store'}});}catch(e){return Response.json({error:e.message},{status:e.status||400});}}`}));
}}]});
const route=await import('../work/tests/onboarding/route.mjs'),{subscriptionConfirmed,onboardingTrack}=await import('../work/tests/onboarding/domain.mjs'),{onboardingGuide}=await import('../work/tests/onboarding/guide.mjs');
const get=()=>route.GET(new Request('https://tymio.test/api/onboarding'));
const post=(body,origin='https://tymio.test')=>route.POST(new Request('https://tymio.test/api/onboarding',{method:'POST',headers:origin?{origin}:{},body:JSON.stringify({expectedTrack:onboardingTrack(globalThis.onboardingFixture.access),...body})}));
const read=async()=>{const response=await get();assert.equal(response.status,200);return response.json()};
beforeEach(()=>{sql.exec('DELETE FROM onboarding_progress');globalThis.onboardingFixture.userId='alice';globalThis.onboardingFixture.access=free;});

test('Onboarding progress belongs to the authenticated user and survives reload reads',async()=>{
 assert.equal((await read()).status,'new');assert.equal(sql.prepare('SELECT COUNT(*) AS count FROM onboarding_progress').get().count,0);
 assert.equal((await post({action:'start',step:'calendar'})).status,200);
 await post({action:'progress',step:'groups'});assert.equal((await read()).step,'groups');
 globalThis.onboardingFixture.userId='bob';assert.equal((await read()).status,'new');
 await post({action:'complete'});globalThis.onboardingFixture.userId='alice';assert.equal((await read()).status,'started');
 globalThis.onboardingFixture.userId=null;assert.equal((await get()).status,401);assert.equal((await post({action:'start'})).status,401);
});
test('An upgrade gets a new welcome without overwriting free progress',async()=>{
 await post({action:'complete'});globalThis.onboardingFixture.access=paid;
 assert.deepEqual(await read(),{track:'paid',status:'new',step:'welcome',checklistHidden:false});
 assert.equal((await post({action:'start',expectedTrack:'free'})).status,409);
 await post({action:'start',step:'documents'});assert.equal((await read()).step,'documents');
 globalThis.onboardingFixture.access=free;assert.equal((await read()).status,'completed');
});
test('Pause/completion resist late progress writes; explicit restart remains possible',async()=>{
 await post({action:'start',step:'calendar'});await post({action:'dismiss',step:'groups'});
 await post({action:'progress',step:'ready'});assert.equal((await read()).status,'dismissed');assert.equal((await read()).step,'groups');
 await post({action:'start',step:'groups'});assert.equal((await read()).status,'started');
 await post({action:'complete'});await post({action:'progress',step:'calendar'});await post({action:'dismiss'});
 assert.equal((await read()).status,'completed');assert.equal((await read()).step,'ready');
 await post({action:'hide_checklist'});assert.equal((await read()).checklistHidden,true);assert.equal((await read()).status,'completed');
 await post({action:'show_checklist'});assert.equal((await read()).checklistHidden,false);
 await post({action:'start',step:'calendar'});assert.equal((await read()).status,'started');
});
test('Commands reject cross-origin, malformed, foreign-user and unavailable-feature input',async()=>{
 for(const origin of ['https://other.test','null',null])assert.equal((await post({action:'start'},origin)).status,403);
 for(const command of [{action:'progress'},{action:'delete'},{action:'start',userId:'bob'},{action:'start',step:'unknown'},{action:'start',step:'mio'},{action:'start',step:'documents'}])assert.equal((await post(command)).status,400);
 assert.equal((await route.POST(new Request('https://tymio.test/api/onboarding',{method:'POST',headers:{origin:'https://tymio.test'},body:'invalid'}))).status,400);
 assert.equal((await read()).status,'new');
});
test('Guide reflects real entitlements, including pilot access without a paid welcome',()=>{
 assert.deepEqual(onboardingGuide(free).map(s=>s.id),['calendar','groups','ready']);
 assert.deepEqual(onboardingGuide(paid).map(s=>s.id),['calendar','mio','groups','documents','ready']);
 const pilot={...paid,paid:false};assert.equal(onboardingTrack(pilot),'free');assert.equal(onboardingGuide(pilot).length,5);
 assert.equal(onboardingGuide({...free,tasks:true}).find(s=>s.id==='mio').page,'tasks');
 assert(!onboardingGuide({...paid,mailDocuments:false}).some(s=>s.id==='documents'));
});
test('Checkout confirmation requires verified paid and active or trialing status',()=>{
 assert.equal(subscriptionConfirmed(paid),true);assert.equal(subscriptionConfirmed({...paid,status:'active'}),true);
 for(const status of ['active','trialing','free','pilot'])assert.equal(subscriptionConfirmed({paid:false,status}),false);
 for(const status of ['past_due','canceled','incomplete','unpaid'])assert.equal(subscriptionConfirmed({paid:true,status}),false);
});
