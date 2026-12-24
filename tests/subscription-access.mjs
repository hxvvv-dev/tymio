import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
import assert from 'node:assert/strict';
const sql=new DatabaseSync(':memory:');
sql.exec(`CREATE TABLE profiles(id TEXT PRIMARY KEY,name TEXT,settings TEXT,email TEXT);
CREATE TABLE calendars(id TEXT PRIMARY KEY,owner TEXT,name TEXT,color TEXT,shared INTEGER);
CREATE TABLE members(calendar_id TEXT,user_id TEXT,role TEXT,PRIMARY KEY(calendar_id,user_id));
CREATE TABLE plan_entitlements(user_id TEXT PRIMARY KEY,plan TEXT,status TEXT,expires TEXT,source TEXT);`);
const wrap=(query,params=[])=>({bind(...p){return wrap(query,p)},async first(){return sql.prepare(query).get(...params)||null},async run(){return {meta:{changes:Number(sql.prepare(query).run(...params).changes)}}}});
globalThis.accessFixture={env:{TYMIO_COMMERCIAL_OPEN:'true',DB:{prepare:wrap,batch:async rows=>Promise.all(rows.map(r=>r.run()))}}};
await build({entryPoints:['lib/tempo-server.ts'],outfile:'work/tests/subscription-access-runtime.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'fixtures',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'fixture'}));
 b.onResolve({filter:/chatgpt-auth$/},()=>({path:'auth',namespace:'fixture'}));
 b.onResolve({filter:/supabase\/server$/},()=>({path:'config',namespace:'fixture'}));
 b.onResolve({filter:/supabase\/data$/},()=>({path:'data',namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({loader:'js',contents:path==='env'?'export const env=globalThis.accessFixture.env;':path==='auth'?`export const getChatGPTUser=async()=>({userId:'fixture',email:'fixture@example.invalid',displayName:'Fixture'});`:path==='config'?`export const authConfig=()=>({enabled:false,ready:false});export const supabaseServer=()=>{};`:`export const supabaseIdentityReady=()=>{};export const supabaseDataEnabled=()=>false;export const supabaseState=()=>{};export const supabaseRole=()=>{};export const supabaseItems=()=>{};export const supabaseSettings=()=>{};export const supabaseSaveItem=()=>{};export const supabaseDeleteItem=()=>{};`}));
}}]});
const {guard}=await import('../work/tests/subscription-access-runtime.mjs');
const request=(path,method='GET')=>new Request('https://tymio.example/api/'+path,{method,headers:{origin:'https://tymio.example'}});
try{
 const businessRoutes=['business','business?companyId=company&export=1','business/mio','business/transfer','business/recovery'];
 async function checkBusiness(expected){
  for(const path of businessRoutes)for(const method of ['GET','POST']){
   let called=false;
   const response=await guard(request(path,method),async()=>{called=true;return {ok:true}});
   assert.equal(response.status,expected,method+' '+path);
   assert.equal(called,expected===200,'Business handler: '+path);
  }
 }
 await checkBusiness(402);
 const proRoutes=['assistant','mail','mail/file','transcribe'];
 for(const path of proRoutes)for(const method of ['GET','POST']){
  let called=false;const r=await guard(request(path,method),async()=>{called=true;return {ok:true}});assert.equal(r.status,402,path);assert.equal(called,false);
 }
 for(const path of ['billing','admin','state','items','calendars','inbox','history','settings','notifications','daily','event-notes']){
  assert.equal((await guard(request(path),async()=>({ok:true}))).status,200,path);
 }
 const access=(plan,status,expires)=>sql.prepare('INSERT OR REPLACE INTO plan_entitlements VALUES (?,?,?,?,?)').run('fixture',plan,status,expires,'stripe');
 const future=new Date(Date.now()+60000).toISOString();
 for(const plan of ['premium','pro']){
  access(plan,'trialing',future);
  await checkBusiness(402);
  for(const path of proRoutes)assert.equal((await guard(request(path,'POST'),async()=>({ok:true}))).status,200,path);
 }
 access('pro','trialing',new Date(Date.now()-1).toISOString());assert.equal((await guard(request('assistant'),async()=>({ok:true}))).status,402);
 access('pro','past_due',future);assert.equal((await guard(request('assistant'),async()=>({ok:true}))).status,402);
 assert.equal((await guard(request('event-notes','POST'),async()=>({ok:true}))).status,200,'manual notes stay available');
 const env=globalThis.accessFixture.env;
 env.TYMIO_COMMERCIAL_OPEN='false';
 env.TYMIO_PRO_PILOT_USER_ID='fixture';
 env.TYMIO_BUSINESS_PILOT_USER_IDS='fixture-other';
 await checkBusiness(402);
 env.TYMIO_BUSINESS_PILOT_USER_IDS='another, fixture';
 await checkBusiness(200);
 env.TYMIO_COMMERCIAL_OPEN='true';
 await checkBusiness(402);
 const foreign=new Request('https://tymio.example/api/items',{method:'POST',headers:{origin:'https://evil.example'}});assert.equal((await guard(foreign,async()=>({ok:true}))).status,403);
 console.log('Accès serveur : calendrier, tâches et notes privées de base, Mio et Documents avec Pro et Premium historique, expiration et impayé vérifiés.');
}finally{sql.close();delete globalThis.accessFixture;}
