import {DatabaseSync} from 'node:sqlite';
import {build} from 'esbuild';
import {readFileSync,readdirSync} from 'node:fs';
import {resolve} from 'node:path';
import assert from 'node:assert/strict';
const sql=new DatabaseSync(':memory:');
for(const file of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+file,'utf8').replaceAll('--> statement-breakpoint',''));
const wrap=(q,p=[])=>({bind(...v){return wrap(q,v)},async first(){return sql.prepare(q).get(...p)||null},async run(){return sql.prepare(q).run(...p)}});
const fixture={db:{prepare:wrap},raw:[],ingested:[],fail:false,messages:['doc','ignored']};globalThis.mailFixture=fixture;
const modules={
 './tempo-server':`export const db=()=>globalThis.mailFixture.db;export class ApiError extends Error{constructor(status,message){super(message);this.status=status}}`,
 './mail-server':`export const requireMail=async()=>{};export const claimMailRequest=async()=>{};export const accessToken=async()=> 'fixture';
  export const ingestMail=async(user,box,id)=>{globalThis.mailFixture.ingested.push(id);return {added:id==='ignored'?0:1,duplicate:0,ignored:id==='ignored'?1:0}};`,
 './mail-providers':`import {MailMessageTooLarge} from './mail-message-size';const fixture=globalThis.mailFixture;
  export const initialPage=()=> 'fixture-page';export const listMail=async()=>({messages:fixture.messages.map(id=>({id})),next:null});
  export const rawMail=async(provider,token,id)=>{if(fixture.fail)throw new Error('provider unavailable');fixture.raw.push(id);if(id==='oversized')throw new MailMessageTooLarge();return new Uint8Array()};`
};
await build({entryPoints:['lib/mail-sync.ts'],outfile:'work/tests/mail-sync-runtime.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'mail-fixtures',setup(b){b.onResolve({filter:/^\.\/(tempo-server|mail-server|mail-providers)$/},a=>({path:a.path,namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},({path})=>({loader:'js',contents:modules[path],resolveDir:resolve('lib')}));}}]});
const {syncMailboxPage,completedMailCheckpoint}=await import('../work/tests/mail-sync-runtime.mjs');
// Real schema with fixture identity, no provider connection or external request.
sql.prepare('INSERT INTO mailboxes(id,user_id,provider,address,tokens,since,scan_end,sync_floor) VALUES(?,?,?,?,?,?,?,?)').run('box','owner','gmail','fixture@example.invalid','encrypted-fixture','2025-01-01T00:00:00.000Z','2025-02-01T00:00:00.000Z','2026-10-01T00:00:00.000Z');
const paused=await syncMailboxPage('owner','box',0);assert.equal(paused.more,true);assert.equal(fixture.raw.length,0);assert.equal(sql.prepare('SELECT cursor FROM mailboxes').get().cursor,'fixture-page');
await assert.rejects(()=>syncMailboxPage('other','box'),e=>e.status===409);
const done=await syncMailboxPage('owner','box');assert.equal(done.added,1);assert.equal(done.ignored,1);assert.equal(sql.prepare('SELECT last_sync FROM mailboxes').get().last_sync,'2026-10-01T00:00:00.000Z');
const again=await syncMailboxPage('owner','box');assert.equal(again.duplicate,2);assert.equal(fixture.raw.length,2);assert.equal(sql.prepare('SELECT count(*) n FROM mail_seen').get().n,2);
sql.exec('UPDATE mailboxes SET connected=0');await assert.rejects(()=>syncMailboxPage('owner','box'),e=>e.status===409);sql.exec('UPDATE mailboxes SET connected=1,last_sync=NULL');await syncMailboxPage('owner','box');assert.equal(fixture.raw.length,2);
sql.exec('DELETE FROM mail_seen');fixture.fail=true;await assert.rejects(()=>syncMailboxPage('owner','box'));assert.equal(sql.prepare('SELECT sync_failures FROM mailboxes').get().sync_failures,1);assert.equal(sql.prepare('SELECT lease FROM mailboxes').get().lease,null);fixture.fail=false;await syncMailboxPage('owner','box');assert.equal(sql.prepare('SELECT sync_failures FROM mailboxes').get().sync_failures,0);
assert.equal(completedMailCheckpoint({last_sync:'2026-10-01',sync_floor:'2026-12-01'},'2026-10-02'),'2026-10-02');
fixture.raw.length=0;fixture.ingested.length=0;fixture.messages=['new-before','oversized','new-after'];
const skipped=await syncMailboxPage('owner','box');
assert.deepEqual(skipped,{added:2,duplicate:0,ignored:0,tooLarge:1,more:false});
assert.deepEqual(fixture.ingested,['new-before','new-after']);
assert.equal(sql.prepare('SELECT count(*) n FROM mail_seen WHERE message_id=?').get('oversized').n,1);
assert.equal(sql.prepare('SELECT cursor FROM mailboxes').get().cursor,null);
assert.equal((await syncMailboxPage('owner','box')).duplicate,3);
assert.deepEqual(fixture.raw,['new-before','oversized','new-after'],'Incremental sync should not fetch the oversized message again');
sql.close();delete globalThis.mailFixture;console.log('Mail: reprise après interruption, périmètre utilisateur, fenêtre historique, messages ignorés dédupliqués, reconnexion et récupération après échec validés. Aucun réseau réel.');
