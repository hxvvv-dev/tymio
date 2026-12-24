import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';

const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+f,'utf8'));
const fixture={userId:'alice',failAudit:false,beforeBatch:null,snapshotReads:0};
const wrap=(query,args=[])=>({query,args,bind(...p){return wrap(query,p)},async first(){return sql.prepare(query).get(...args)||null},async all(){return {results:sql.prepare(query).all(...args)}},async run(){return run(query,args)}});
function run(query,args){if(fixture.failAudit&&query.startsWith('INSERT INTO business_audit'))throw new Error('Simulated audit storage failure');if(/^SELECT/i.test(query))return {results:sql.prepare(query).all(...args),meta:{changes:0}};const result=sql.prepare(query).run(...args);return {results:[],meta:{changes:Number(result.changes)}};}
fixture.db={prepare:wrap,async batch(statements){if(statements.some(s=>/^SELECT .*FROM business_products\b/s.test(s.query)))fixture.snapshotReads++;if(fixture.beforeBatch){const f=fixture.beforeBatch;fixture.beforeBatch=null;f();}sql.exec('BEGIN IMMEDIATE');try{const results=statements.map(s=>run(s.query,s.args));sql.exec('COMMIT');return results;}catch(e){sql.exec('ROLLBACK');throw e;}}};
globalThis.businessFixture=fixture;
await build({entryPoints:{route:'app/api/business/route.ts',mio:'app/api/business/mio/route.ts',recovery:'app/api/business/recovery/route.ts',server:'lib/business-server.ts'},outdir:'work/tests/business',bundle:true,platform:'node',format:'esm',outExtension:{'.js':'.mjs'},plugins:[{name:'fixture',setup(b){b.onResolve({filter:/(^@\/lib\/tempo-server$|^\.\/tempo-server$)/},()=>({path:'server',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({loader:'js',contents:`export class ApiError extends Error{constructor(status,message){super(message);this.status=status}};export const db=()=>globalThis.businessFixture.db;export async function guard(req,fn){try{const id=globalThis.businessFixture.userId;if(!id)throw new ApiError(401,'Non connecté');return Response.json(await fn({userId:id,displayName:id}),{headers:{'Cache-Control':'no-store'}});}catch(e){return Response.json({error:e.message},{status:e.status||(e.name==='ZodError'?400:500)});}}`}));}}]});
const route=await import('../work/tests/business/route.mjs');
const mio=await import('../work/tests/business/mio.mjs');
const recovery=await import('../work/tests/business/recovery.mjs');
const call=(b,origin='https://tymio.test')=>route.POST(new Request('https://tymio.test/api/business',{method:'POST',headers:origin?{origin}:{},body:JSON.stringify(b)}));
const state=async cid=>{const r=await route.GET(new Request('https://tymio.test/api/business'+(cid?'?companyId='+cid:'')));assert.equal(r.status,200,await r.clone().text());return r.json()};
const ok=async b=>{const r=await call(b);assert.equal(r.status,200,await r.clone().text());return r.json()};
const company=async(name='Atelier')=>(await ok({action:'create_company',name,timezone:'Europe/Paris'})).companyId;
const product=(sku='CHAIR')=>({sku,name:'Chaise '+sku,description:'',category:'Mobilier',barcode:'',unit:'unité',purchaseCents:1200,saleCents:2400,vatBps:2000,minStock:2,maxStock:20});
const person=(name='Contact',kind='customer')=>({name,kind,email:'',phone:'',address:'',notes:''});
const addProduct=async(cid,fields=product())=>{await ok({action:'save_product',companyId:cid,id:null,version:0,product:fields});return (await state(cid)).products.find(p=>p.sku===fields.sku)};
const addContact=async(cid,fields=person())=>{await ok({action:'save_contact',companyId:cid,id:null,version:0,contact:fields});return (await state(cid)).contacts.find(c=>c.name===fields.name)};
const count=t=>sql.prepare('SELECT COUNT(*) n FROM '+t).get().n;
const member=(cid,id,role)=>sql.prepare('INSERT INTO business_members(company_id,user_id,name,role,joined_at) VALUES(?,?,?,?,?)').run(cid,id,id,role,new Date().toISOString());
beforeEach(()=>{sql.exec('DELETE FROM business_stock_movements;DELETE FROM business_audit;DELETE FROM business_invitations;DELETE FROM business_contacts;DELETE FROM business_products;DELETE FROM business_members;DELETE FROM business_companies;DELETE FROM account_deletions;DELETE FROM ai_usage');fixture.userId='alice';fixture.failAudit=false;fixture.beforeBatch=null;fixture.snapshotReads=0;});

const askMio = companyId => mio.POST(new Request('https://tymio.test/api/business/mio', {
 method: 'POST', headers: {origin: 'https://tymio.test'}, body: JSON.stringify({companyId, message: 'Bilan'}),
}));
const exportSnapshot = companyId => route.GET(new Request(`https://tymio.test/api/business?companyId=${companyId}&export=1`));
const exportRecovery = companyId => recovery.GET(new Request(`https://tymio.test/api/business/recovery?companyId=${companyId}`));
const usage = bucket => sql.prepare('SELECT calls FROM ai_usage WHERE bucket=?').get(bucket)?.calls;

test('Mio quotas are atomic under concurrency, shared across companies per user and checked before snapshot reads', async t => {
 t.mock.timers.enable({apis: ['Date'], now: new Date('2026-10-28T12:03:00Z')});
 const cid = await company(), other = await company('Autre atelier');
 member(cid, 'bob', 'employee');
 const responses = await Promise.all(Array.from({length: 32}, () => askMio(cid)));
 assert.equal(responses.filter(response => response.status === 200).length, 30);
 assert.equal(responses.filter(response => response.status === 429).length, 2);
 assert.match((await responses.find(response => response.status === 429).json()).error, /12 minutes/);
 assert.equal(fixture.snapshotReads, 30);
 assert.equal((await askMio(other)).status, 429);
 assert.equal(usage(`business:company:${other}:mio:2026-10-28T12:00`), undefined);
 fixture.userId = 'outsider';
 assert.equal((await askMio(cid)).status, 403);
 assert.equal(count('ai_usage'), 2);
 fixture.userId = 'bob';
 assert.equal((await askMio(cid)).status, 200);
 assert.equal(usage(`business:company:${cid}:mio:2026-10-28T12:00`), 31);
 assert.equal(fixture.snapshotReads, 31);
});

test('Data and recovery exports share quotas, release expired buckets and leave calendar AI usage alone', async t => {
 t.mock.timers.enable({apis: ['Date'], now: new Date('2026-10-28T12:14:30Z')});
 const cid = await company();
 member(cid, 'bob', 'manager');
 const userBucket = 'user:alice:business:export:2026-10-28T12:00';
 const companyBucket = `business:company:${cid}:export:2026-10-28T12:00`;
 const calendarBucket = 'user:alice:2026-10-28';
 sql.prepare('INSERT INTO ai_usage(bucket,calls) VALUES (?,9)').run(calendarBucket);
 assert.equal((await exportSnapshot(cid)).status, 200);
 for (let copy = 0; copy < 4; copy++) assert.equal((await exportRecovery(cid)).status, 200);
 assert.equal(fixture.snapshotReads, 5);
 assert.equal((await exportRecovery(cid)).status, 429);
 assert.match((await (await exportSnapshot(cid)).json()).error, /une minute/);
 assert.equal(usage(userBucket), 5);
 assert.equal(usage(companyBucket), 5);
 sql.prepare('UPDATE ai_usage SET calls=30 WHERE bucket=?').run(companyBucket);
 fixture.userId = 'bob';
 assert.equal((await exportRecovery(cid)).status, 403);
 assert.equal((await exportSnapshot(cid)).status, 429);
 assert.equal(usage('user:bob:business:export:2026-10-28T12:00'), undefined);
 assert.equal(fixture.snapshotReads, 5);
 assert.equal((await askMio(cid)).status, 200);
 assert.equal((await state(cid)).company.id, cid);
 fixture.userId = 'alice';
 t.mock.timers.setTime(Date.parse('2026-10-28T12:15:00Z'));
 assert.equal((await exportSnapshot(cid)).status, 200);
 assert.equal(usage(userBucket), undefined);
 assert.equal(usage(companyBucket), undefined);
 assert.equal(usage(calendarBucket), 9);
 assert.equal(usage('user:alice:business:export:2026-10-28T12:15'), 1);
});

test('Business tenant isolation, owner creation and normalized company duplicates',async()=>{
 const a=await company();await addProduct(a);assert.equal((await state(a)).company.role,'owner');
 assert.equal((await call({action:'create_company',name:' atelier ',timezone:'Europe/Paris'})).status,409);
 fixture.userId='bob';const b=await company('Autre');assert.deepEqual((await state()).companies.map(x=>x.id),[b]);
 assert.equal((await route.GET(new Request('https://tymio.test/api/business?companyId='+a))).status,403);
 const p=sql.prepare('SELECT * FROM business_products WHERE company_id=?').get(a);
 assert.equal((await call({action:'stock',companyId:a,productId:p.id,version:p.version,delta:1,reason:'Réception',requestId:crypto.randomUUID()})).status,403);
 assert.equal((await call({action:'save_product',companyId:b,id:p.id,version:p.version,product:product()})).status,409);
 assert.equal(sql.prepare('SELECT company_id FROM business_products WHERE id=?').get(p.id).company_id,a);
});
test('Role matrix redacts costs and blocks supplier/contact/stock/team writes',async()=>{
 const cid=await company(),p=await addProduct(cid),supplier=await addContact(cid,person('Fournisseur','supplier'));await addContact(cid);
 for(const role of ['manager','sales','accountant','employee'])member(cid,role,role);
 fixture.userId='sales';let s=await state(cid);assert.equal(s.products[0].purchaseCents,null);assert.equal(s.contacts.length,1);assert.equal(s.contacts[0].kind,'customer');assert.equal(s.audit.length,0);assert.equal(s.members.length,0);
 assert.equal((await call({action:'save_contact',companyId:cid,id:null,version:0,contact:person('Interdit','supplier')})).status,403);
 assert.equal((await call({action:'save_contact',companyId:cid,id:supplier.id,version:supplier.version,contact:person('Détourné','customer')})).status,409);
 assert.equal((await call({action:'archive_contact',companyId:cid,id:supplier.id,version:1,archived:true})).status,409);
 assert.equal((await call({action:'stock',companyId:cid,productId:p.id,version:1,delta:1,reason:'Réception',requestId:crypto.randomUUID()})).status,403);
 assert.equal((await route.GET(new Request('https://tymio.test/api/business?companyId='+cid+'&export=1'))).status,403);
 await ok({action:'save_contact',companyId:cid,id:null,version:0,contact:person('Client commercial')});
 fixture.userId='employee';s=await state(cid);assert.equal(s.products[0].purchaseCents,null);assert.deepEqual(s.contacts,[]);assert.deepEqual(s.audit,[]);
 fixture.userId='accountant';s=await state(cid);assert.equal(s.products[0].purchaseCents,1200);assert.equal(s.contacts.length,3);assert.equal(s.audit.length,0);
 const exp=await (await route.GET(new Request('https://tymio.test/api/business?companyId='+cid+'&export=1'))).json();assert.deepEqual(exp.audit,[]);assert.equal(exp.catalogue[0].purchaseCents,1200);
 assert.equal((await call({action:'save_product',companyId:cid,id:p.id,version:1,product:product()})).status,403);
 fixture.userId='manager';assert.equal((await call({action:'invite',companyId:cid,role:'employee'})).status,403);assert.equal((await call({action:'save_company',companyId:cid,version:1,name:'Changement',timezone:'Europe/Paris'})).status,403);
});
test('Stock is nonnegative, versioned, atomically audited and idempotent across races',async()=>{
 const cid=await company(),p=await addProduct(cid);const movement={action:'stock',companyId:cid,productId:p.id,version:p.version,delta:5,reason:'Réception réelle',requestId:crypto.randomUUID()};
 const replies=await Promise.all([call(movement),call(movement)]);assert.deepEqual(replies.map(r=>r.status),[200,200]);assert.equal(count('business_stock_movements'),1);
 let s=await state(cid);assert.equal(s.products[0].quantity,5);assert.equal(s.products[0].version,2);assert.equal(s.movements[0].productName,p.name);assert.equal(s.movements[0].quantityAfter,5);
 assert.equal((await call({...movement,delta:8})).status,409);assert.equal((await call({...movement,reason:'Autre motif'})).status,409);
 member(cid,'manager','manager');fixture.userId='manager';assert.equal((await call(movement)).status,409);fixture.userId='alice';
 assert.equal((await call({...movement,delta:-6,version:2,requestId:crypto.randomUUID()})).status,409);
 const competing=await Promise.all([call({...movement,delta:-3,version:2,requestId:crypto.randomUUID()}),call({...movement,delta:-3,version:2,requestId:crypto.randomUUID()})]);assert.deepEqual(competing.map(r=>r.status).sort(),[200,409]);
 assert.equal((await state(cid)).products[0].quantity,2);assert.equal(count('business_stock_movements'),2);
 const beforeAudit=count('business_audit');fixture.failAudit=true;assert.equal((await call({...movement,version:3,delta:2,requestId:crypto.randomUUID()})).status,500);fixture.failAudit=false;
 assert.equal((await state(cid)).products[0].quantity,2);assert.equal(count('business_stock_movements'),2);assert.equal(count('business_audit'),beforeAudit);
});
test('Product CAS, SKU uniqueness, archive constraints and import rollback',async()=>{
 const cid=await company(),p=await addProduct(cid);await ok({action:'save_product',companyId:cid,id:p.id,version:1,product:{...product(),saleCents:2500}});
 assert.equal((await call({action:'save_product',companyId:cid,id:p.id,version:1,product:product()})).status,409);
 assert.equal((await call({action:'save_product',companyId:cid,id:null,version:0,product:product(' chair ')})).status,409);
 assert.equal((await call({action:'save_product',companyId:cid,id:null,version:0,product:{...product('BAD'),minStock:9,maxStock:1}})).status,400);
 await ok({action:'stock',companyId:cid,productId:p.id,version:2,delta:1,reason:'Réception',requestId:crypto.randomUUID()});
 assert.equal((await call({action:'archive_product',companyId:cid,id:p.id,version:3,archived:true})).status,409);
 const before=count('business_audit');assert.equal((await call({action:'import_products',companyId:cid,rows:[product('NEW'),product('CHAIR')]})).status,409);
 assert.equal(count('business_products'),1);assert.equal(count('business_audit'),before);
 assert.equal((await call({action:'import_products',companyId:cid,rows:[product('A'),product(' a ')]})).status,400);
 await ok({action:'import_products',companyId:cid,rows:[product('NEW'),product('NEW2')]});assert.equal(count('business_products'),3);assert.equal((await state(cid)).products.find(p=>p.sku==='NEW').quantity,0);
 const newp=(await state(cid)).products.find(p=>p.sku==='NEW');await ok({action:'archive_product',companyId:cid,id:newp.id,version:1,archived:true});await ok({action:'archive_product',companyId:cid,id:newp.id,version:2,archived:false});
});
test('Contacts are unique by company/kind/name and atomic imports respect capacity',async()=>{
 const cid=await company(),c=await addContact(cid);assert.equal((await call({action:'save_contact',companyId:cid,id:null,version:0,contact:person(' contact ')})).status,409);
 await ok({action:'save_contact',companyId:cid,id:c.id,version:1,contact:person('Modifié')});assert.equal((await call({action:'archive_contact',companyId:cid,id:c.id,version:1,archived:true})).status,409);
 assert.equal((await call({action:'import_contacts',companyId:cid,rows:[person('Nouveau'),person('Modifié')]})).status,409);assert.equal(count('business_contacts'),1);
 const insert=sql.prepare("INSERT INTO business_contacts(id,company_id,kind,name,name_key,created_at,updated_at) VALUES(?,?,'customer',?,?,?,?)");for(let i=1;i<999;i++)insert.run('seed'+i,cid,'Seed '+i,'SEED '+i,'now','now');
 const before=count('business_audit');assert.equal((await call({action:'import_contacts',companyId:cid,rows:[person('Cap A'),person('Cap B')]})).status,409);assert.equal(count('business_contacts'),999);assert.equal(count('business_audit'),before);
});
test('Invitations are hashed, single-use, revocable and owner rights are immutable',async()=>{
 const cid=await company();let issued=await ok({action:'invite',companyId:cid,role:'manager'});let row=sql.prepare('SELECT * FROM business_invitations').get();assert.notEqual(row.token_hash,issued.invitationCode);assert.equal(row.token_hash.length,64);
 fixture.userId='bob';await ok({action:'join',code:issued.invitationCode});assert.equal((await state(cid)).company.role,'manager');assert.equal((await ok({action:'join',code:issued.invitationCode})).replayed,true);
 fixture.userId='eve';assert.equal((await call({action:'join',code:issued.invitationCode})).status,409);
 fixture.userId='alice';issued=await ok({action:'invite',companyId:cid,role:'employee'});row=sql.prepare('SELECT * FROM business_invitations WHERE used_by IS NULL').get();await ok({action:'revoke_invitation',companyId:cid,id:row.id});fixture.userId='eve';assert.equal((await call({action:'join',code:issued.invitationCode})).status,409);
 fixture.userId='alice';await ok({action:'member_role',companyId:cid,userId:'bob',role:'employee',expectedRole:'manager'});assert.equal((await call({action:'remove_member',companyId:cid,userId:'bob',expectedRole:'manager'})).status,409);
 assert.equal((await call({action:'member_role',companyId:cid,userId:'alice',role:'employee',expectedRole:'employee'})).status,409);
 await ok({action:'remove_member',companyId:cid,userId:'bob',expectedRole:'employee'});fixture.userId='bob';assert.equal((await route.GET(new Request('https://tymio.test/api/business?companyId='+cid))).status,403);
});
test('Revocation between authorization and write, plus deletion state, prevents mutation',async()=>{
 const cid=await company(),p=await addProduct(cid);member(cid,'manager','manager');fixture.userId='manager';
 fixture.beforeBatch=()=>sql.prepare('DELETE FROM business_members WHERE company_id=? AND user_id=?').run(cid,'manager');
 assert.equal((await call({action:'stock',companyId:cid,productId:p.id,version:1,delta:1,reason:'Réception',requestId:crypto.randomUUID()})).status,409);assert.equal(count('business_stock_movements'),0);
 fixture.userId='alice';await ok({action:'invite',companyId:cid,role:'employee'});member(cid,'other','manager');sql.prepare("INSERT INTO account_deletions(user_id,requested_at,status) VALUES('alice','now','pending')").run();
 fixture.userId='other';assert.equal((await route.GET(new Request('https://tymio.test/api/business?companyId='+cid))).status,403);assert.equal((await call({action:'save_product',companyId:cid,id:p.id,version:1,product:product()})).status,403);
 fixture.userId='alice';assert.equal((await call({action:'create_company',name:'Nouvelle',timezone:'Europe/Paris'})).status,403);
});
test('Invitation expiry/revocation and simultaneous joins never create two members',async()=>{
 const cid=await company(),expired=await ok({action:'invite',companyId:cid,role:'employee'});sql.prepare("UPDATE business_invitations SET expires_at='2000-01-01T00:00:00Z' WHERE company_id=?").run(cid);
 fixture.userId='bob';assert.equal((await call({action:'join',code:expired.invitationCode})).status,409);fixture.userId='alice';
 const revoked=await ok({action:'invite',companyId:cid,role:'employee'});fixture.userId='bob';fixture.beforeBatch=()=>sql.prepare('UPDATE business_invitations SET revoked=1 WHERE company_id=?').run(cid);assert.equal((await call({action:'join',code:revoked.invitationCode})).status,409);assert.equal(count('business_members'),1);
 fixture.userId='alice';const issued=await ok({action:'invite',companyId:cid,role:'employee'});fixture.userId='bob';
 const first=call({action:'join',code:issued.invitationCode});fixture.userId='eve';const second=call({action:'join',code:issued.invitationCode});
 const joined=await Promise.all([first,second]);assert.equal(joined.filter(r=>r.status===200).length,1);assert.equal(joined.filter(r=>r.status===409).length,1);assert.equal(count('business_members'),2);
});
test('Exports read one coherent snapshot, are bounded, and include reimportable catalogues',async()=>{
 const cid=await company(),p=await addProduct(cid);await ok({action:'stock',companyId:cid,productId:p.id,version:1,delta:3,reason:'Réception',requestId:crypto.randomUUID()});
 const exported=await route.GET(new Request('https://tymio.test/api/business?companyId='+cid+'&export=1'));assert.equal(exported.status,200);const data=await exported.json();assert.equal(data.products[0].quantity,data.movements[0].quantityAfter);assert(!('quantity' in data.catalogue[0]));
 const other=await company('Copie');await ok({action:'import_products',companyId:other,rows:data.catalogue});assert.equal((await state(other)).products[0].quantity,0);
 const insert=sql.prepare("INSERT INTO business_audit(id,company_id,actor_id,actor_name,entity_type,action,entity_id,detail,created_at) VALUES(?,?,'alice','alice','test','test','test','test','now')");for(let i=0;i<10001;i++)insert.run('audit'+i,cid);
 assert.equal((await state(cid)).audit.length,100);assert.equal((await route.GET(new Request('https://tymio.test/api/business?companyId='+cid+'&export=1'))).status,413);
});
test('API rejects unauthenticated, foreign-origin, forged fields and oversize JSON',async()=>{
 const cid=await company();for(const origin of [null,'https://evil.test','null'])assert.equal((await call({action:'invite',companyId:cid,role:'employee'},origin)).status,403);
 assert.equal((await call({action:'create_company',name:'Nouveau',timezone:'Europe/Paris',ownerId:'bob'})).status,400);
 assert.equal((await call({action:'import_products',companyId:cid,rows:Array(101).fill(product())})).status,400);
 const request=new Request('https://tymio.test/api/business',{method:'POST',headers:{origin:'https://tymio.test'},body:'x'.repeat(512001)});assert.equal((await route.POST(request)).status,413);
 fixture.userId=null;assert.equal((await route.GET(new Request('https://tymio.test/api/business'))).status,401);assert.equal((await call({action:'create_company',name:'Nouveau',timezone:'Europe/Paris'})).status,401);
});

test('only the current owner can permanently delete the named company and its dependent records',async()=>{
 const cid=await company('Atelier bleu'),other=await company('Maison');
 const p=await addProduct(cid);
 await ok({action:'stock',companyId:cid,productId:p.id,version:p.version,delta:2,reason:'Réception',requestId:crypto.randomUUID()});
 await addContact(cid);
 const {invitationCode}=await ok({action:'invite',companyId:cid,role:'employee'});
 member(cid,'bob','manager');
 const command={action:'delete_company',companyId:cid,confirmation:'Atelier bleu',version:(await state(cid)).company.version};
 fixture.userId='bob';
 assert.equal((await call(command)).status,403);
 fixture.userId='alice';
 assert.equal((await call({...command,confirmation:'Maison'})).status,409);
 assert.equal((await call({...command,version:command.version+1})).status,409);
 assert.equal((await state(cid)).products.length,1);
 await ok(command);
 for(const table of ['members','contacts','products','stock_movements','invitations','audit']){
  assert.equal(sql.prepare('SELECT count(*) n FROM business_'+table+' WHERE company_id=?').get(cid).n,0,table);
 }
 assert.equal((await state(other)).companies.length,1);
 fixture.userId='cara';
 assert.equal((await call({action:'join',code:invitationCode})).status,404);
});
