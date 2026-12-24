import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';

const sql=new DatabaseSync(':memory:');
sql.exec('PRAGMA foreign_keys=ON');
for(const file of readdirSync('drizzle').filter(file=>file.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+file,'utf8'));
const fixture={userId:'alice',failAudit:false,beforeBatch:null};
function run(query,args){
 if(fixture.failAudit&&query.startsWith('INSERT INTO business_audit'))throw new Error('Audit unavailable');
 if(/^SELECT/i.test(query))return {results:sql.prepare(query).all(...args),meta:{changes:0}};
 return {results:[],meta:{changes:Number(sql.prepare(query).run(...args).changes)}};
}
const wrap=(query,args=[])=>({query,args,bind(...values){return wrap(query,values)},async first(){return sql.prepare(query).get(...args)||null},async all(){return {results:sql.prepare(query).all(...args)}},async run(){return run(query,args)}});
fixture.db={prepare:wrap,async batch(statements){
 if(fixture.beforeBatch){const callback=fixture.beforeBatch;fixture.beforeBatch=null;callback();}
 sql.exec('BEGIN IMMEDIATE');
 try{const result=statements.map(statement=>run(statement.query,statement.args));sql.exec('COMMIT');return result;}
 catch(error){sql.exec('ROLLBACK');throw error;}
}};
globalThis.businessTransferFixture=fixture;
await build({entryPoints:{route:'app/api/business/transfer/route.ts',server:'lib/business-transfer-server.ts',business:'lib/business-server.ts'},outdir:'work/tests/business-transfer',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'},plugins:[{name:'fixture',setup(builder){
 builder.onResolve({filter:/(^@\/lib\/tempo-server$|^\.\/tempo-server$)/},()=>({path:'server',namespace:'fixture'}));
 builder.onLoad({filter:/.*/,namespace:'fixture'},()=>({loader:'js',contents:`
 export class ApiError extends Error{constructor(status,message){super(message);this.status=status;}}
 export const db=()=>globalThis.businessTransferFixture.db;
 export async function guard(request,fn){try{const id=globalThis.businessTransferFixture.userId;if(!id)throw new ApiError(401,'Non connecté');return Response.json(await fn({userId:id,displayName:id}),{headers:{'Cache-Control':'no-store'}});}catch(error){return Response.json({error:error.message},{status:error.status||(error.name==='ZodError'?400:500)});}}
 `}));
}}]});
const {GET,POST}=await import('../work/tests/business-transfer/route.mjs');
const {businessTransferCommand}=await import('../work/tests/business-transfer/server.mjs');
const {businessCommand}=await import('../work/tests/business-transfer/business.mjs');
const call=(body,origin='https://tymio.test')=>POST(new Request('https://tymio.test/api/business/transfer',{method:'POST',headers:origin?{origin}:{},body:JSON.stringify(body)}));
const get=(id='A')=>GET(new Request('https://tymio.test/api/business/transfer?companyId='+id));
const ok=async body=>{const response=await call(body);assert.equal(response.status,200,await response.clone().text());return response.json();};
const pending=async()=>{const response=await get();assert.equal(response.status,200,await response.clone().text());return (await response.json()).transfer;};
const request=(extra={})=>({action:'request',companyId:'A',targetUserId:'bob',companyVersion:1,requestId:crypto.randomUUID(),...extra});
const answer=(action,transferId)=>({action,companyId:'A',transferId});
const company=(id='A',owner='alice',name='Atelier')=>{
 sql.prepare('INSERT INTO business_companies(id,owner_id,name,name_key,created_at,updated_at) VALUES(?,?,?,?,?,?)').run(id,owner,name,name.toUpperCase(),'2026-10-01T10:00:00.000Z','2026-10-01T10:00:00.000Z');
 member(id,owner,'owner');
};
const member=(cid,user,role='employee',joined='2026-10-01T10:00:00.000Z')=>sql.prepare('INSERT INTO business_members(company_id,user_id,name,role,joined_at) VALUES(?,?,?,?,?)').run(cid,user,user,role,joined);
const count=(table)=>sql.prepare('SELECT count(*) n FROM '+table).get().n;
function assertOwner(expected){
 assert.equal(sql.prepare("SELECT owner_id FROM business_companies WHERE id='A'").get().owner_id,expected);
 assert.deepEqual(sql.prepare("SELECT user_id FROM business_members WHERE company_id='A' AND role='owner'").all().map(row=>row.user_id),[expected]);
}
function markDeleting(user){sql.prepare("INSERT INTO account_deletions(user_id,requested_at,status) VALUES(?,'now','pending')").run(user);}
beforeEach(()=>{
 sql.exec('DELETE FROM business_stock_movements;DELETE FROM business_audit;DELETE FROM business_invitations;DELETE FROM business_products;DELETE FROM business_companies;DELETE FROM account_deletions;');
 fixture.userId='alice';fixture.failAudit=false;fixture.beforeBatch=null;
 company();member('A','bob');member('A','carol','manager');
});

test('Transfer needs a session, exact origin, strict fields and an existing tenant membership',async()=>{
 fixture.userId=null;assert.equal((await call(request())).status,401);assert.equal((await get()).status,401);
 fixture.userId='alice';for(const origin of [null,'null','https://evil.test'])assert.equal((await call(request(),origin)).status,403);
 assert.equal((await call({...request(),ownerId:'mallory'})).status,400);
 assert.equal((await call(request({companyVersion:0}))).status,400);
 assert.equal((await POST(new Request('https://tymio.test/api/business/transfer',{method:'POST',headers:{origin:'https://tymio.test'},body:'x'.repeat(8193)}))).status,413);
 assert.equal((await GET(new Request('https://tymio.test/api/business/transfer'))).status,400);
 fixture.userId='mallory';assert.equal((await get()).status,403);assert.equal((await call(request())).status,403);
 assert.equal(count('business_ownership_transfers'),0);assertOwner('alice');
});

test('Only the owner can choose an existing non-owner; pending details are private to both parties',async()=>{
 fixture.userId='carol';assert.equal((await call(request())).status,403);
 fixture.userId='alice';assert.equal((await call(request({targetUserId:'alice'}))).status,400);
 assert.equal((await call(request({targetUserId:'mallory'}))).status,409);
 assert.equal((await call(request({companyVersion:2}))).status,409);
 const issued=await ok(request());const ownerView=await pending();assert.equal(ownerView.id,issued.transferId);assert.equal(ownerView.fromUserId,'alice');assert.equal(ownerView.targetUserId,'bob');
 assert.equal(Date.parse(ownerView.expiresAt)-Date.parse(ownerView.createdAt),48*60*60*1000);
 fixture.userId='bob';assert.equal((await pending()).id,issued.transferId);
 fixture.userId='carol';assert.equal(await pending(),null);assert.equal((await call(answer('accept',issued.transferId))).status,403);assert.equal((await call(answer('cancel',issued.transferId))).status,403);
 company('B','carol','Autre entreprise');assert.equal((await call({...answer('accept',issued.transferId),companyId:'B'})).status,404);
 assertOwner('alice');
});

test('Repeated and concurrent requests create one pending request and one audit entry',async()=>{
 const command=request();const replies=await Promise.all([call(command),call(command)]);
 assert.deepEqual(replies.map(reply=>reply.status),[200,200]);const results=await Promise.all(replies.map(reply=>reply.json()));
 assert.equal(results[0].transferId,results[1].transferId);assert.equal(count('business_ownership_transfers'),1);assert.equal(count('business_audit'),1);
 assert.equal((await ok(command)).replayed,true);assert.equal((await call({...command,targetUserId:'carol'})).status,409);
 assert.equal((await call(request())).status,409);assertOwner('alice');
});

test('Accepting transfers exactly one owner, demotes the former owner and revokes outstanding invitations',async()=>{
 sql.exec("INSERT INTO business_invitations(id,company_id,token_hash,role,created_by,created_at,expires_at) VALUES('invite','A','hash','employee','alice','2026','2099');");
 const issued=await ok(request());fixture.userId='alice';assert.equal((await call(answer('accept',issued.transferId))).status,403);
 fixture.userId='bob';await ok(answer('accept',issued.transferId));assertOwner('bob');
 assert.equal(sql.prepare("SELECT role FROM business_members WHERE company_id='A' AND user_id='alice'").get().role,'manager');
 assert.equal(sql.prepare("SELECT role FROM business_members WHERE company_id='A' AND user_id='carol'").get().role,'manager');
 assert.equal(sql.prepare("SELECT version FROM business_companies WHERE id='A'").get().version,2);
 assert.equal(sql.prepare("SELECT revoked FROM business_invitations WHERE id='invite'").get().revoked,1);
 assert.equal(await pending(),null);assert.equal(count('business_audit'),2);
 assert.equal((await ok(answer('accept',issued.transferId))).replayed,true);assert.equal(count('business_audit'),2);
 fixture.userId='alice';assert.equal((await call(request({targetUserId:'carol',companyVersion:2}))).status,403);
});

test('Concurrent acceptance is idempotent and cannot duplicate audit or versions',async()=>{
 const issued=await ok(request());fixture.userId='bob';
 const replies=await Promise.all([call(answer('accept',issued.transferId)),call(answer('accept',issued.transferId))]);
 assert.deepEqual(replies.map(reply=>reply.status),[200,200]);assertOwner('bob');assert.equal(count('business_audit'),2);
 assert.equal(sql.prepare("SELECT version FROM business_companies WHERE id='A'").get().version,2);
 assert.equal(sql.prepare("SELECT version FROM business_members WHERE company_id='A' AND user_id='bob'").get().version,2);
});

test('Cancellation and refusal retain ownership, are repeatable, and release the pending slot',async()=>{
 const cancelled=await ok(request());await ok(answer('cancel',cancelled.transferId));assert.equal((await ok(answer('cancel',cancelled.transferId))).replayed,true);
 fixture.userId='bob';assert.equal((await call(answer('accept',cancelled.transferId))).status,409);
 fixture.userId='alice';const declined=await ok(request());fixture.userId='bob';await ok(answer('decline',declined.transferId));assert.equal((await ok(answer('decline',declined.transferId))).replayed,true);
 assert.equal((await call(answer('accept',declined.transferId))).status,409);assertOwner('alice');
 fixture.userId='alice';await ok(request());assert.equal(sql.prepare("SELECT count(*) n FROM business_ownership_transfers WHERE status='pending'").get().n,1);assert.equal(count('business_audit'),5);
});

test('Acceptance races with cancellation or refusal resolve to one terminal action',async()=>{
 const issued=await ok(request());
 const replies=await Promise.all([
  businessTransferCommand({userId:'alice'},answer('cancel',issued.transferId)).then(()=>200,error=>error.status),
  businessTransferCommand({userId:'bob'},answer('accept',issued.transferId)).then(()=>200,error=>error.status),
 ]);
 assert.deepEqual(replies.sort(),[200,409]);const transfer=sql.prepare('SELECT status FROM business_ownership_transfers').get();
 assertOwner(transfer.status==='accepted'?'bob':'alice');assert.equal(count('business_audit'),2);
});

for(const action of ['cancel','decline'])test(`Concurrent ${action} is idempotent without repeated audit entries`,async()=>{
 const issued=await ok(request());fixture.userId=action==='cancel'?'alice':'bob';
 const replies=await Promise.all([call(answer(action,issued.transferId)),call(answer(action,issued.transferId))]);
 assert.deepEqual(replies.map(reply=>reply.status),[200,200]);assertOwner('alice');assert.equal(count('business_audit'),2);
});

test('Expiry blocks acceptance and permits a fresh request without reusing the expired key',async()=>{
 const command=request(),issued=await ok(command);sql.prepare("UPDATE business_ownership_transfers SET expires_at='2000-01-01T00:00:00Z' WHERE id=?").run(issued.transferId);
 fixture.userId='bob';assert.equal(await pending(),null);assert.equal((await call(answer('accept',issued.transferId))).status,409);
 fixture.userId='alice';assert.equal((await call(command)).status,409);const next=await ok(request());assert.notEqual(next.transferId,issued.transferId);
 assert.equal(sql.prepare('SELECT status FROM business_ownership_transfers WHERE id=?').get(issued.transferId).status,'expired');assertOwner('alice');
});

test('Company edits and target role changes invalidate stale requests',async()=>{
 const first=await ok(request());sql.exec("UPDATE business_companies SET version=version+1 WHERE id='A'");fixture.userId='bob';
 assert.equal(await pending(),null);assert.equal((await call(answer('accept',first.transferId))).status,409);
 fixture.userId='alice';const second=await ok(request({companyVersion:2}));sql.exec("UPDATE business_members SET role='sales',version=version+1 WHERE company_id='A' AND user_id='bob'");fixture.userId='bob';
 assert.equal((await call(answer('accept',second.transferId))).status,409);assert.equal(await pending(),null);assertOwner('alice');
});

test('A removed and newly joined target cannot accept its former membership request',async()=>{
 const issued=await ok(request());sql.exec("DELETE FROM business_members WHERE company_id='A' AND user_id='bob'");fixture.userId='bob';
 assert.equal((await call(answer('accept',issued.transferId))).status,403);
 member('A','bob','employee','2026-11-01T12:00:00.000Z');assert.equal((await call(answer('accept',issued.transferId))).status,409);assert.equal(await pending(),null);assertOwner('alice');
});

test('Removing a member permanently invalidates its pending transfer even when rejoined at the same timestamp',async()=>{
 const issued=await ok(request());
 await businessCommand({userId:'alice'},{action:'remove_member',companyId:'A',userId:'bob',expectedRole:'employee'});
 const transfer=sql.prepare('SELECT status,resolved_at FROM business_ownership_transfers WHERE id=?').get(issued.transferId);
 assert.equal(transfer.status,'invalidated');assert.ok(transfer.resolved_at);
 assert.equal(sql.prepare("SELECT count(*) n FROM business_audit WHERE action='member.removed'").get().n,1);
 member('A','bob');fixture.userId='bob';
 assert.equal(await pending(),null);assert.equal((await call(answer('accept',issued.transferId))).status,409);assertOwner('alice');
 fixture.userId='alice';const next=await ok(request());assert.notEqual(next.transferId,issued.transferId);
});

test('A failed member removal leaves its transfer pending and audit failure rolls the removal back',async()=>{
 const issued=await ok(request());
 const remove={action:'remove_member',companyId:'A',userId:'bob',expectedRole:'employee'};
 await assert.rejects(businessCommand({userId:'alice'},{...remove,expectedRole:'sales'}),error=>error.status===409);
 assert.equal((await pending()).id,issued.transferId);assert.equal(count('business_audit'),1);
 fixture.failAudit=true;await assert.rejects(businessCommand({userId:'alice'},remove),/Audit unavailable/);fixture.failAudit=false;
 assert.ok(sql.prepare("SELECT user_id FROM business_members WHERE company_id='A' AND user_id='bob'").get());
 assert.equal((await pending()).id,issued.transferId);assert.equal(count('business_audit'),1);assertOwner('alice');
});

test('Revocation or deletion between permission checks and mutation blocks ownership changes',async()=>{
 const issued=await ok(request());fixture.userId='bob';fixture.beforeBatch=()=>sql.exec("DELETE FROM business_members WHERE company_id='A' AND user_id='bob'");
 assert.equal((await call(answer('accept',issued.transferId))).status,409);assertOwner('alice');assert.equal(count('business_audit'),1);
 member('A','bob');fixture.beforeBatch=()=>markDeleting('alice');assert.equal((await call(answer('accept',issued.transferId))).status,409);assertOwner('alice');
 sql.exec('DELETE FROM account_deletions');fixture.beforeBatch=()=>markDeleting('bob');assert.equal((await call(answer('accept',issued.transferId))).status,409);assertOwner('alice');
});

test('Request rechecks owner and target account status inside its write batch',async()=>{
 fixture.beforeBatch=()=>markDeleting('bob');assert.equal((await call(request())).status,409);assert.equal(count('business_ownership_transfers'),0);
 sql.exec('DELETE FROM account_deletions');fixture.beforeBatch=()=>sql.exec("UPDATE business_members SET role='manager' WHERE company_id='A' AND user_id='alice'");
 assert.equal((await call(request())).status,409);assert.equal(count('business_ownership_transfers'),0);assert.equal(count('business_audit'),0);
});

test('Audit failures roll back the entire request and acceptance',async()=>{
 fixture.failAudit=true;assert.equal((await call(request())).status,500);assert.equal(count('business_ownership_transfers'),0);assertOwner('alice');fixture.failAudit=false;
 const issued=await ok(request());fixture.userId='bob';fixture.failAudit=true;
 assert.equal((await call(answer('accept',issued.transferId))).status,500);assertOwner('alice');assert.equal(sql.prepare('SELECT status FROM business_ownership_transfers').get().status,'pending');assert.equal(count('business_audit'),1);
 fixture.failAudit=false;await ok(answer('accept',issued.transferId));assertOwner('bob');
});

test('Conflicting company names abort acceptance atomically and can be resolved before retry',async()=>{
 company('B','bob','Atelier');const issued=await ok(request());fixture.userId='bob';
 assert.equal((await call(answer('accept',issued.transferId))).status,409);assertOwner('alice');assert.equal(sql.prepare('SELECT status FROM business_ownership_transfers').get().status,'pending');assert.equal(count('business_audit'),1);
 sql.exec("UPDATE business_companies SET name='Autre',name_key='AUTRE' WHERE id='B'");await ok(answer('accept',issued.transferId));assertOwner('bob');
});

test('An old accepted transfer cannot regain ownership after a later transmission',async()=>{
 const first=await ok(request());fixture.userId='bob';await ok(answer('accept',first.transferId));
 const second=await ok(request({targetUserId:'carol',companyVersion:2}));fixture.userId='carol';await ok(answer('accept',second.transferId));assertOwner('carol');
 fixture.userId='bob';assert.equal((await call(answer('accept',first.transferId))).status,409);assertOwner('carol');assert.equal(count('business_audit'),4);
});
