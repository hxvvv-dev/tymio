import assert from 'node:assert/strict';
import {test} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
import {mkdirSync,readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';

// No provider HTTP calls, local files, accounts, or persistent databases are used.
const sql=new DatabaseSync(':memory:');
for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+file,'utf8').replaceAll('--> statement-breakpoint',''));
const statement=(query,params=[])=>({bind(...values){return statement(query,values)},async first(){return sql.prepare(query).get(...params)||null},async run(){return {meta:sql.prepare(query).run(...params)}}});
const realNow=Date.now,realFetch=globalThis.fetch;
const fixture={db:{prepare:statement},paid:new Set(),sealed:new Map(),documents:new Map(),raw:[],ingested:[],pages:new Map(),queries:[],clock:realNow(),stepMs:0,ready:true,fail:false};
const key=(user,box,message)=>JSON.stringify([user,box,message]);
fixture.exists=async(...parts)=>fixture.documents.has(key(...parts));
fixture.ingest=async(user,box,id)=>{fixture.ingested.push(id);if(id==='still-ignored')return {added:0,duplicate:0,ignored:1};if(await fixture.exists(user,box,id))return {added:0,duplicate:1,ignored:0};fixture.documents.set(key(user,box,id),{deleted:false});return {added:1,duplicate:0,ignored:0};};
// Simulated envelope retains the authenticated-data binding contract of encrypt/decrypt.
fixture.encrypt=async(value,context)=>{const token=crypto.randomUUID();fixture.sealed.set(token,{value:structuredClone(value),context});return token;};
fixture.decrypt=async(token,context)=>{const sealed=fixture.sealed.get(token);if(!sealed||sealed.context!==context)throw new Error('Invalid authenticated envelope');return structuredClone(sealed.value);};
globalThis.mailRescanFixture=fixture;Date.now=()=>fixture.clock;globalThis.fetch=async()=>{throw new Error('Unexpected external HTTP call in isolated rescan test');};
mkdirSync('work/tests',{recursive:true});
const modules={
 './tempo-server':`export const db=()=>globalThis.mailRescanFixture.db;export class ApiError extends Error{constructor(status,message){super(message);this.status=status}}`,
 './mail-server':`const f=()=>globalThis.mailRescanFixture;export const requireMail=async user=>{if(!f().paid.has(user)){const e=new Error('Premium required');e.status=403;throw e}};export const claimMailRequest=async()=>{};export const accessToken=async()=> 'fixture-access';export const encrypt=(...args)=>f().encrypt(...args);export const decrypt=(...args)=>f().decrypt(...args);export const ingestMail=(...args)=>f().ingest(...args);`,
 './mail-document-store':`export const documentExists=(...args)=>globalThis.mailRescanFixture.exists(...args);`,
 './mail-providers':`import {MailMessageTooLarge} from './mail-message-size';const f=()=>globalThis.mailRescanFixture;export const mailReady=()=>f().ready;export const initialPage=()=> 'fixture-page-1';export const listMail=async(provider,token,page)=>{f().queries.push(page);if(f().fail)throw new Error('Provider unavailable');return structuredClone(f().pages.get(page)||{messages:[],next:null});};export const rawMail=async(provider,token,id)=>{f().raw.push(id);f().clock+=f().stepMs;if(id==='oversized')throw new MailMessageTooLarge();return new Uint8Array([1]);};`
};
try{
 await build({entryPoints:['lib/mail-rescan.ts'],outfile:'work/tests/mail-rescan-runtime.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'isolated-rescan',setup(build){build.onResolve({filter:/^\.\/(tempo-server|mail-server|mail-document-store|mail-providers)$/},args=>({path:args.path,namespace:'fixture'}));build.onLoad({filter:/.*/,namespace:'fixture'},args=>({loader:'js',contents:modules[args.path],resolveDir:resolve('lib')}));}}]});
 const {rescanMailbox}=await import('../work/tests/mail-rescan-runtime.mjs');
 const setup=()=>{
  sql.exec('DELETE FROM mail_seen;DELETE FROM mailboxes;');fixture.paid=new Set(['owner','other']);fixture.sealed.clear();fixture.documents.clear();fixture.raw=[];fixture.ingested=[];fixture.pages=new Map();fixture.queries=[];fixture.clock=realNow();fixture.stepMs=0;fixture.ready=true;fixture.fail=false;
  for(const [id,user] of [['box','owner'],['box-2','owner'],['other-box','other']])sql.prepare('INSERT INTO mailboxes(id,user_id,provider,address,tokens,since,last_sync,cursor,scan_end,sync_floor,last_attempt,sync_failures) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)').run(id,user,'gmail',id+'@example.invalid','fixture-encrypted-token','2025-01-01T00:00:00Z','2026-10-01T00:00:00Z','normal-sync-page','2026-10-02T00:00:00Z','2026-10-01T00:00:00Z',1234,2);
 };
 const start=(extra={})=>({id:'box',confirm:true,months:3,...extra});
 const checkpoint=()=>sql.prepare('SELECT since,last_sync,cursor,scan_end,sync_floor,last_attempt,sync_failures FROM mailboxes WHERE id=?').get('box');
 const released=()=>{const box=sql.prepare('SELECT lease,lease_until FROM mailboxes WHERE id=?').get('box');assert.equal(box.lease,null);assert.equal(box.lease_until,0);};
 await test('rescan: authenticated Premium access and explicit confirmation are mandatory',async()=>{
  setup();await assert.rejects(()=>rescanMailbox('free',start()),e=>e.status===403);await assert.rejects(()=>rescanMailbox('owner',start({confirm:false})),e=>e.status===400);await assert.rejects(()=>rescanMailbox('other',start()),e=>e.status===409);assert.equal(fixture.queries.length,0);
 });
 await test('rescan: active lease and disconnected or paused mailboxes cannot be scanned',async()=>{
  setup();sql.prepare('UPDATE mailboxes SET lease=?,lease_until=? WHERE id=?').run('another-worker',fixture.clock+60000,'box');await assert.rejects(()=>rescanMailbox('owner',start()),e=>e.status===409);assert.equal(sql.prepare('SELECT lease FROM mailboxes WHERE id=?').get('box').lease,'another-worker');
  sql.exec("UPDATE mailboxes SET lease=NULL,lease_until=0,connected=0 WHERE id='box'");await assert.rejects(()=>rescanMailbox('owner',start()),e=>e.status===409);
  sql.exec("UPDATE mailboxes SET connected=1,enabled=0 WHERE id='box'");await assert.rejects(()=>rescanMailbox('owner',start()),e=>e.status===409);assert.equal(fixture.queries.length,0);
 });
 await test('rescan: previously ignored messages are reconsidered; tombstones and ordinary checkpoints survive',async()=>{
  setup();const before=checkpoint();for(const id of ['old-ignored','deleted','live','unrelated'])sql.prepare('INSERT INTO mail_seen(user_id,mailbox_id,message_id,processed_at) VALUES(?,?,?,?)').run('owner','box',id,'old-checkpoint');
  fixture.documents.set(key('owner','box','deleted'),{deleted:true});fixture.documents.set(key('owner','box','live'),{deleted:false});fixture.pages.set('fixture-page-1',{messages:['old-ignored','deleted','live','still-ignored'].map(id=>({id})),next:null});
  const result=await rescanMailbox('owner',start());assert.deepEqual(result,{added:1,duplicate:2,ignored:1,tooLarge:0,more:false,cursor:null});assert.deepEqual(fixture.raw,['old-ignored','still-ignored']);assert.equal(fixture.documents.get(key('owner','box','deleted')).deleted,true);assert.deepEqual(checkpoint(),before);
  assert.equal(sql.prepare('SELECT processed_at FROM mail_seen WHERE message_id=?').get('old-ignored').processed_at,'old-checkpoint','Existing seen rows are never removed or rewritten');assert.equal(sql.prepare('SELECT count(*) count FROM mail_seen').get().count,5);released();
 });
 await test('rescan: a deadline returns a scoped cursor and resumes at the next unprocessed offset',async()=>{
  setup();fixture.pages.set('fixture-page-1',{messages:['a','b','c'].map(id=>({id})),next:'fixture-page-2'});fixture.pages.set('fixture-page-2',{messages:[{id:'d'}],next:null});fixture.stepMs=10;
  const first=await rescanMailbox('owner',start(),fixture.clock+5);assert.equal(first.added,1);assert.equal(first.more,true);const envelope=fixture.sealed.get(first.cursor);assert.equal(envelope.context,'mail-rescan:owner');assert.equal(envelope.value.offset,1);released();
  const second=await rescanMailbox('owner',start({cursor:first.cursor}));assert.equal(second.added,2);assert.equal(second.more,true);assert.equal(fixture.sealed.get(second.cursor).value.offset,0);assert.equal(fixture.sealed.get(second.cursor).value.page,'fixture-page-2');
  const third=await rescanMailbox('owner',start({cursor:second.cursor}));assert.equal(third.added,1);assert.equal(third.cursor,null);assert.deepEqual(fixture.raw,['a','b','c','d']);assert.deepEqual(fixture.queries,['fixture-page-1','fixture-page-1','fixture-page-2']);released();
 });
 await test('rescan: an oversized message is reported without skipping the next valid message',async()=>{
  setup();const before=checkpoint();fixture.pages.set('fixture-page-1',{messages:['small-before','oversized','small-after'].map(id=>({id})),next:null});
  const result=await rescanMailbox('owner',start());
  assert.deepEqual(result,{added:2,duplicate:0,ignored:0,tooLarge:1,more:false,cursor:null});
  assert.deepEqual(fixture.ingested,['small-before','small-after']);assert.deepEqual(checkpoint(),before);released();
 });
 await test('rescan: cursor is bound to the session user, mailbox and expiry',async()=>{
  setup();fixture.pages.set('fixture-page-1',{messages:[{id:'a'}],next:null});const first=await rescanMailbox('owner',start(),0);assert.equal(first.more,true);assert.equal(fixture.raw.length,0);
  await assert.rejects(()=>rescanMailbox('other',start({cursor:first.cursor})),e=>e.status===400);await assert.rejects(()=>rescanMailbox('owner',start({id:'box-2',cursor:first.cursor})),e=>e.status===400);await assert.rejects(()=>rescanMailbox('owner',start({cursor:'tampered'})),e=>e.status===400);
  fixture.clock+=3600001;await assert.rejects(()=>rescanMailbox('owner',start({cursor:first.cursor})),e=>e.status===400);assert.equal(fixture.queries.length,1);released();
 });
 await test('rescan: opaque cursor schema rejects offsets outside a bounded provider page',async()=>{
  setup();const cursor=await fixture.encrypt({id:'box',page:'fixture-page-1',offset:11,expires:fixture.clock+10000},'mail-rescan:owner');await assert.rejects(()=>rescanMailbox('owner',start({cursor})),e=>e.status===400);assert.equal(fixture.queries.length,0);
 });
 await test('rescan: service errors release the mailbox lease without changing the checkpoint',async()=>{
  setup();const before=checkpoint();fixture.ready=false;await assert.rejects(()=>rescanMailbox('owner',start()),e=>e.status===503);released();fixture.ready=true;fixture.fail=true;await assert.rejects(()=>rescanMailbox('owner',start()),/Provider unavailable/);released();assert.deepEqual(checkpoint(),before);
 });
 await test('rescan: provider pages are bounded and only one page is handled per invocation',async()=>{
  setup();fixture.pages.set('fixture-page-1',{messages:Array.from({length:11},(_,i)=>({id:String(i)})),next:null});await assert.rejects(()=>rescanMailbox('owner',start()),e=>e.status===502);assert.equal(fixture.raw.length,0);released();
  fixture.pages.set('fixture-page-1',{messages:[{id:'a'}],next:'fixture-page-2'});fixture.pages.set('fixture-page-2',{messages:[{id:'b'}],next:null});const result=await rescanMailbox('owner',start());assert.equal(result.more,true);assert.deepEqual(fixture.raw,['a']);assert.equal(fixture.queries.filter(q=>q==='fixture-page-2').length,0);
 });
}finally{Date.now=realNow;globalThis.fetch=realFetch;delete globalThis.mailRescanFixture;sql.close();}
