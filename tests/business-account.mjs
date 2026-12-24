import {test,beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');
for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')).sort())sql.exec(readFileSync('drizzle/'+f,'utf8'));
const wrap=(query,args=[])=>({bind(...p){return wrap(query,p)},async first(){return sql.prepare(query).get(...args)||null},async run(){return {meta:{changes:Number(sql.prepare(query).run(...args).changes)}}}});
globalThis.businessAccountDb={prepare:wrap};
await build({entryPoints:['lib/business-account.ts'],outfile:'work/tests/business-account.mjs',bundle:true,platform:'node',format:'esm',plugins:[{name:'fixture',setup(b){b.onResolve({filter:/^\.\/tempo-server$/},()=>({path:'server',namespace:'fixture'}));b.onLoad({filter:/.*/,namespace:'fixture'},()=>({loader:'js',contents:`export class ApiError extends Error{constructor(status,message){super(message);this.status=status}};export const db=()=>globalThis.businessAccountDb;`}));}}]});
const {assertBusinessAccountDeletion,businessAccountCleanupStatements}=await import('../work/tests/business-account.mjs');
beforeEach(()=>{sql.exec("DELETE FROM business_audit;DELETE FROM business_stock_movements;DELETE FROM business_products;DELETE FROM business_companies;INSERT INTO business_companies(id,owner_id,name,name_key,created_at,updated_at) VALUES('A','alice','A','A','2026','2026');INSERT INTO business_members(company_id,user_id,name,role,joined_at) VALUES('A','alice','Alice','owner','2026'),('A','bob','Bob','manager','2026');");});
test('Deleting a business owner account is refused before Auth can be orphaned',async()=>{
 await assert.rejects(()=>assertBusinessAccountDeletion('alice'),e=>e.status===409);
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM business_companies').get().n,1);
 await assertBusinessAccountDeletion('bob');
});
test('Non-owner account cleanup preserves business records and pseudonymizes authors',async()=>{
 sql.exec("INSERT INTO business_audit(id,company_id,actor_id,actor_name,entity_type,action,entity_id,detail,created_at) VALUES('log','A','bob','Bob','product','created','p','Produit créé','2026');INSERT INTO business_invitations(id,company_id,token_hash,role,created_by,created_at,expires_at,used_by) VALUES('invite','A','hash','employee','alice','2026','2027','bob');");
 for(const statement of businessAccountCleanupStatements('bob'))await statement.run();
 assert.equal(sql.prepare("SELECT COUNT(*) n FROM business_members WHERE user_id='bob'").get().n,0);
 const audit=sql.prepare('SELECT actor_id,actor_name,detail FROM business_audit').get();assert.equal(audit.actor_name,'Ancien membre');assert.notEqual(audit.actor_id,'bob');assert.equal(audit.detail,'Produit créé');
 assert.notEqual(sql.prepare('SELECT used_by FROM business_invitations').get().used_by,'bob');
 assert.equal(sql.prepare('SELECT COUNT(*) n FROM business_companies').get().n,1);
 assert.equal(sql.prepare("SELECT role FROM business_members WHERE user_id='alice'").get().role,'owner');
});

test('Account cleanup invalidates transfer requests and removes recovery retry metadata without deleting the company',async()=>{
 sql.exec("INSERT INTO business_ownership_transfers(id,company_id,from_user_id,target_user_id,from_name,target_name,company_version,target_member_version,target_joined_at,request_id,created_at,expires_at) VALUES('transfer','A','alice','bob','Alice','Bob',1,1,'2026','request','2026','2027');INSERT INTO business_recoveries(user_id,request_id,company_id,payload_hash,created_at) VALUES('bob','recovery','A','hash','2026');");
 for(const statement of businessAccountCleanupStatements('bob'))await statement.run();
 const transfer=sql.prepare('SELECT * FROM business_ownership_transfers').get();
 assert.equal(transfer.status,'invalidated');assert.notEqual(transfer.target_user_id,'bob');assert.equal(transfer.target_name,'Ancien membre');assert(transfer.resolved_at);
 assert.equal(sql.prepare('SELECT count(*) n FROM business_recoveries').get().n,0);
 assert.equal(sql.prepare('SELECT owner_id FROM business_companies').get().owner_id,'alice');
});
