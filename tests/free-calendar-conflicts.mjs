import {test,after} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {build} from 'esbuild';

const sql=new DatabaseSync(':memory:');
for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+file,'utf8'));
const wrap=(query,params=[])=>({bind(...p){return wrap(query,p)},async first(){return sql.prepare(query).get(...params)||null},async all(){return {results:sql.prepare(query).all(...params)}},async run(){return {meta:{changes:Number(sql.prepare(query).run(...params).changes)}}}});
globalThis.freeConflictFixture={env:{TYMIO_COMMERCIAL_OPEN:'true',DB:{prepare:wrap,batch:async rows=>Promise.all(rows.map(r=>r.run()))}}};
await build({entryPoints:{server:'lib/tempo-server.ts',occurrence:'app/api/occurrence/route.ts'},outdir:'work/tests/free-conflicts',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'},plugins:[{name:'fixtures',setup(b){
 b.onResolve({filter:/^cloudflare:workers$/},()=>({path:'env',namespace:'fixture'}));
 b.onResolve({filter:/chatgpt-auth$/},()=>({path:'auth',namespace:'fixture'}));
 b.onResolve({filter:/supabase\/server$/},()=>({path:'config',namespace:'fixture'}));
 b.onResolve({filter:/supabase\/data$/},()=>({path:'data',namespace:'fixture'}));
 b.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({loader:'js',contents:path==='env'?'export const env=globalThis.freeConflictFixture.env;':path==='auth'?`export const getChatGPTUser=async()=>({userId:'fixture',email:'fixture@example.invalid',displayName:'Fixture'});`:path==='config'?`export const authConfig=()=>({enabled:false,ready:false});export const supabaseServer=()=>{};`:`export const supabaseIdentityReady=()=>{};export const supabaseDataEnabled=()=>false;export const supabaseState=()=>{};export const supabaseRole=()=>{};export const supabaseItems=()=>{};export const supabaseSettings=()=>{};export const supabaseSaveItem=()=>{};export const supabaseDeleteItem=()=>{};export const supabaseOccurrence=()=>{};`}));
}}]});
const {saveItem}=await import('../work/tests/free-conflicts/server.mjs');
const occurrence=await import('../work/tests/free-conflicts/occurrence.mjs');
sql.prepare('INSERT INTO profiles(id,name,settings) VALUES(?,?,?)').run('fixture','Fixture','{}');
sql.prepare('INSERT INTO calendars(id,owner,name,color,shared) VALUES(?,?,?,?,0)').run('calendar','fixture','Personnel','#5273d8');
sql.prepare('INSERT INTO members(calendar_id,user_id,role) VALUES(?,?,?)').run('calendar','fixture','owner');
const base={id:'new-event',calendarId:'calendar',version:0,kind:'event',title:'Rendez-vous',category:'personnel',start:'2035-06-03T09:00:00.000Z',end:'2035-06-03T10:00:00.000Z',due:null,duration:60,priority:'normal',status:'todo',location:'',notes:'',reminder:15,repeat:'none',repeatUntil:null,timezone:'UTC',flexible:false,participants:[],assigneeIds:[]};
function seed(item){sql.prepare('INSERT INTO items(id,calendar_id,data,version,updated_at) VALUES(?,?,?,?,?)').run(item.id,item.calendarId,JSON.stringify(item),item.version,new Date().toISOString());}
function reset(){sql.exec('DELETE FROM history; DELETE FROM items; DELETE FROM plan_entitlements;');}

test('The base plan can create a task, and that task blocks overlapping appointments',async()=>{
 reset();
 const saved=await saveItem('fixture',{...base,id:'task',kind:'task',title:'Tâche de base'});
 assert.equal(saved.item.version,1);
 await assert.rejects(saveItem('fixture',base),e=>e.status===409&&e.message.includes('Tâche de base'));
 reset();
 seed({...base,id:'visible-event',version:1,title:'Autre rendez-vous'});
 await assert.rejects(saveItem('fixture',base),e=>e.status===409&&e.message.includes('Autre rendez-vous'));
});
test('Moving a recurring appointment still respects tasks visible in the base plan',async()=>{
 const series={...base,id:'series',version:1,repeat:'daily',start:'2035-06-03T08:00:00.000Z',end:'2035-06-03T09:00:00.000Z'};
 const move=()=>occurrence.POST(new Request('https://tymio.example/api/occurrence',{method:'POST',headers:{origin:'https://tymio.example','Content-Type':'application/json'},body:JSON.stringify({item:{...series,start:base.start,end:base.end,occurrence:series.start}})}));
 reset();seed(series);assert.equal((await move()).status,200);
 reset();seed(series);seed({...base,id:'task',version:1,kind:'task',title:'Tâche de base'});
 const blocked=await move();assert.equal(blocked.status,409);assert.match((await blocked.json()).error,/Tâche de base/);
});
after(()=>{sql.close();delete globalThis.freeConflictFixture;});
