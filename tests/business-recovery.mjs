import {test, beforeEach} from 'node:test';
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync, readdirSync} from 'node:fs';

const sql = new DatabaseSync(':memory:');
sql.exec('PRAGMA foreign_keys=ON');
for (const file of readdirSync('drizzle').filter(name => name.endsWith('.sql')).sort()) sql.exec(readFileSync('drizzle/' + file, 'utf8'));
const fixture = {userId: 'alice', beforeBatch: null, failAudit: false, batches: []};
const wrap = (query, args = []) => ({query, args, bind(...values) { return wrap(query, values); }, async first() { return sql.prepare(query).get(...args) || null; }, async all() { return {results: sql.prepare(query).all(...args)}; }});
function execute(query, args) {
  if (fixture.failAudit && query.startsWith('INSERT INTO business_audit')) throw new Error('Audit unavailable');
  if (/^SELECT/i.test(query)) return {results: sql.prepare(query).all(...args), meta: {changes: 0}};
  return {results: [], meta: {changes: Number(sql.prepare(query).run(...args).changes)}};
}
fixture.db = {prepare: wrap, async batch(statements) {
  fixture.batches.push(statements);
  if (fixture.beforeBatch) { const before = fixture.beforeBatch; fixture.beforeBatch = null; before(); }
  sql.exec('BEGIN IMMEDIATE');
  try { const result = statements.map(statement => execute(statement.query, statement.args)); sql.exec('COMMIT'); return result; }
  catch (error) { sql.exec('ROLLBACK'); throw error; }
}};
globalThis.businessRecoveryFixture = fixture;
await build({entryPoints: {recovery: 'app/api/business/recovery/route.ts', business: 'app/api/business/route.ts'}, outdir: 'work/tests/business-recovery', bundle: true, platform: 'node', format: 'esm', outExtension: {'.js': '.mjs'}, plugins: [{name: 'fixture', setup(build) {
  build.onResolve({filter: /(^@\/lib\/tempo-server$|^\.\/tempo-server$)/}, () => ({path: 'server', namespace: 'fixture'}));
  build.onLoad({filter: /.*/, namespace: 'fixture'}, () => ({loader: 'js', contents: `export class ApiError extends Error{constructor(status,message){super(message);this.status=status;}};export const db=()=>globalThis.businessRecoveryFixture.db;export async function guard(req,fn){try{const id=globalThis.businessRecoveryFixture.userId;if(!id)throw new ApiError(401,'Non connecté');return Response.json(await fn({userId:id,displayName:id}),{headers:{'Cache-Control':'no-store'}});}catch(e){return Response.json({error:e.message},{status:e.status||(e.name==='ZodError'?400:500)});}}`}));
}}]});
const recovery = await import('../work/tests/business-recovery/recovery.mjs');
const business = await import('../work/tests/business-recovery/business.mjs');
const origin = 'https://tymio.test';
const request = (body, from = origin) => new Request(origin + '/api/business/recovery', {method: 'POST', headers: from ? {origin: from} : {}, body: JSON.stringify(body)});
const restore = body => recovery.POST(request(body));
const readBackup = companyId => recovery.GET(new Request(origin + '/api/business/recovery?companyId=' + companyId));
const command = body => business.POST(request(body));
const ok = async responsePromise => { const response = await responsePromise; assert.equal(response.status, 200, await response.clone().text()); return response.json(); };
const createCompany = async (name = 'Atelier') => (await ok(command({action: 'create_company', name, timezone: 'Europe/Paris'}))).companyId;
const product = (sku = 'SKU-001') => ({sku, name: 'Produit ' + sku, description: '', category: 'Papeterie', barcode: '', unit: 'unité', purchaseCents: 250, saleCents: 600, vatBps: 2000, minStock: 5, maxStock: 20});
const contact = (name = 'Client', kind = 'customer') => ({kind, name, email: '', phone: '', address: '', notes: ''});
const backup = () => ({format: 'tymio-business-recovery', schemaVersion: 1, exportedAt: '2026-10-28T12:00:00.000Z', company: {name: 'Entreprise source', timezone: 'Europe/Paris', currency: 'EUR'}, products: [{...product(), quantity: 3, archived: false}], contacts: [{...contact(), archived: false}]});
const restoreInput = (data = backup(), name = 'Copie de reprise') => ({action: 'restore', requestId: crypto.randomUUID(), name, backup: data});
const count = table => sql.prepare('SELECT COUNT(*) AS n FROM ' + table).get().n;
const companyProducts = cid => sql.prepare('SELECT * FROM business_products WHERE company_id=? ORDER BY sku').all(cid);
const addMember = (cid, user, role) => sql.prepare('INSERT INTO business_members(company_id,user_id,name,role,joined_at) VALUES(?,?,?,?,?)').run(cid, user, user, role, '2026-10-28T12:00:00.000Z');
beforeEach(() => {
  sql.exec('DELETE FROM business_stock_movements; DELETE FROM business_audit; DELETE FROM business_invitations; DELETE FROM business_contacts; DELETE FROM business_products; DELETE FROM business_members; DELETE FROM business_companies; DELETE FROM account_deletions; DELETE FROM ai_usage;');
  fixture.userId = 'alice'; fixture.beforeBatch = null; fixture.failAudit = false; fixture.batches = [];
});

test('Recovery exports and restores all operational records without replacing source or copying access', async () => {
  const source = await createCompany();
  await ok(command({action: 'save_product', companyId: source, id: null, version: 0, product: product()}));
  const original = companyProducts(source)[0];
  await ok(command({action: 'stock', companyId: source, productId: original.id, version: 1, delta: 7, reason: 'Réception réelle', requestId: crypto.randomUUID()}));
  await ok(command({action: 'save_product', companyId: source, id: null, version: 0, product: product('ARCHIVE')}));
  const archived = companyProducts(source).find(row => row.sku === 'ARCHIVE');
  await ok(command({action: 'archive_product', companyId: source, id: archived.id, version: 1, archived: true}));
  await ok(command({action: 'save_contact', companyId: source, id: null, version: 0, contact: contact()}));
  await ok(command({action: 'save_contact', companyId: source, id: null, version: 0, contact: contact('Ancien fournisseur', 'supplier')}));
  const supplier = sql.prepare("SELECT id FROM business_contacts WHERE kind='supplier'").get();
  await ok(command({action: 'archive_contact', companyId: source, id: supplier.id, version: 1, archived: true}));
  addMember(source, 'bob', 'manager');
  await ok(command({action: 'invite', companyId: source, role: 'employee'}));
  const saved = await ok(readBackup(source));
  assert.equal(saved.format, 'tymio-business-recovery');
  assert.equal(saved.products.length, 2); assert.equal(saved.contacts.length, 2);
  assert.equal(saved.products.find(row => row.sku === 'SKU-001').quantity, 7);
  assert.equal(saved.products.find(row => row.sku === 'ARCHIVE').archived, true);
  assert.equal(saved.contacts.find(row => row.kind === 'supplier').archived, true);
  assert(!('members' in saved)); assert(!('audit' in saved));
  const restored = await ok(restore(restoreInput(saved)));
  assert.notEqual(restored.companyId, source);
  assert.equal(companyProducts(source).find(row => row.id === original.id).quantity, 7);
  const restoredProducts = companyProducts(restored.companyId);
  assert.equal(restoredProducts.find(row => row.sku === 'SKU-001').quantity, 7);
  assert.equal(restoredProducts.find(row => row.sku === 'SKU-001').cost_cents, 250);
  assert(!restoredProducts.some(row => row.id === original.id));
  assert.deepEqual(sql.prepare('SELECT user_id,role FROM business_members WHERE company_id=?').all(restored.companyId).map(row => ({...row})), [{user_id: 'alice', role: 'owner'}]);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM business_invitations WHERE company_id=?').get(restored.companyId).n, 0);
  const movement = sql.prepare('SELECT * FROM business_stock_movements WHERE company_id=?').get(restored.companyId);
  assert.equal(movement.delta, 7); assert.equal(movement.quantity_after, 7); assert.match(movement.reason, /sauvegarde de reprise/);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM business_audit WHERE company_id=?').get(restored.companyId).n, 1);
  assert.equal(sql.prepare('SELECT action FROM business_audit WHERE company_id=?').get(restored.companyId).action, 'company.restored');
});

test('Recovery snapshot is owner-only, isolated and checks rights in the read batch', async () => {
  const cid = await createCompany();
  for (const role of ['manager', 'sales', 'accountant', 'employee']) addMember(cid, role, role);
  for (const user of ['manager', 'sales', 'accountant', 'employee', 'outsider']) {
    fixture.userId = user; assert.equal((await readBackup(cid)).status, 403);
  }
  fixture.userId = 'alice';
  fixture.beforeBatch = () => { sql.prepare("UPDATE business_members SET role='manager' WHERE company_id=? AND user_id='alice'").run(cid); sql.prepare("UPDATE business_companies SET owner_id='manager' WHERE id=?").run(cid); };
  assert.equal((await readBackup(cid)).status, 403);
  fixture.userId = null;
  assert.equal((await readBackup(cid)).status, 401);
  assert.equal((await restore(restoreInput())).status, 401);
});

test('Recovery retries are idempotent, payload-bound and safe under concurrent requests', async () => {
  const input = restoreInput();
  const replies = await Promise.all([restore(input), restore(input)]);
  const data = await Promise.all(replies.map(response => ok(Promise.resolve(response))));
  assert.equal(data[0].companyId, data[1].companyId); assert(data.some(row => row.replayed));
  assert.equal(count('business_companies'), 1); assert.equal(count('business_recoveries'), 1); assert.equal(count('business_stock_movements'), 1);
  assert.equal((await restore({...input, name: 'Autre nom'})).status, 409);
  const changed = structuredClone(input); changed.backup.products[0].quantity = 5;
  assert.equal((await restore(changed)).status, 409);
  fixture.userId = 'bob';
  const other = await ok(restore(input)); assert.notEqual(other.companyId, data[0].companyId);
  assert.equal(count('business_companies'), 2);
  fixture.userId = 'alice'; sql.prepare("DELETE FROM business_members WHERE company_id=? AND user_id='alice'").run(data[0].companyId);
  assert.equal((await restore(input)).status, 403);
});

test('Invalid snapshots, normalized duplicates and forged permissions are rejected before any write', async () => {
  const invalid = [];
  const change = mutate => { const value = backup(); mutate(value); invalid.push(value); };
  change(value => value.products[0].quantity = -1);
  change(value => value.products[0].quantity = 1.5);
  change(value => value.products[0].archived = true);
  change(value => value.products[0].maxStock = 1);
  change(value => value.products[0].purchaseCents = null);
  change(value => value.products.push({...value.products[0], sku: ' sku-001 '}));
  change(value => value.contacts.push({...value.contacts[0], name: ' client '}));
  change(value => value.company.currency = 'USD');
  change(value => value.company.timezone = 'Not/A_Zone');
  change(value => value.members = [{userId: 'intruder', role: 'owner'}]);
  change(value => value.exportedAt = 'yesterday');
  change(value => value.schemaVersion = 2);
  change(value => value.products = Array(1001).fill(value.products[0]));
  for (const value of invalid) assert.equal((await restore(restoreInput(value))).status, 400);
  assert.equal(count('business_companies'), 0); assert.equal(count('business_recoveries'), 0);
  const input = restoreInput();
  assert.equal((await restore({...input, ownerId: 'bob'})).status, 400);
  assert.equal((await restore({...input, companyId: 'source-to-overwrite'})).status, 400);
});

test('Recovery fails atomically when the audit write fails or company name is already used', async () => {
  const source = await createCompany('Déjà présente');
  const before = count('business_audit');
  fixture.failAudit = true;
  assert.equal((await restore(restoreInput())).status, 500);
  fixture.failAudit = false;
  assert.equal(count('business_companies'), 1); assert.equal(count('business_recoveries'), 0); assert.equal(count('business_products'), 0); assert.equal(count('business_contacts'), 0); assert.equal(count('business_stock_movements'), 0); assert.equal(count('business_audit'), before);
  assert.equal((await restore(restoreInput(backup(), ' déjà présente '))).status, 409);
  assert.equal(sql.prepare('SELECT id FROM business_companies').get().id, source);
});

test('Recovery enforces account deletion and the company cap at mutation time', async () => {
  sql.prepare("INSERT INTO account_deletions(user_id,requested_at,status) VALUES('alice','now','pending')").run();
  assert.equal((await restore(restoreInput())).status, 403);
  sql.exec('DELETE FROM account_deletions');
  fixture.beforeBatch = () => sql.prepare("INSERT INTO account_deletions(user_id,requested_at,status) VALUES('alice','now','pending')").run();
  assert.equal((await restore(restoreInput())).status, 409); assert.equal(count('business_companies'), 0);
  sql.exec('DELETE FROM account_deletions');
  for (let i = 0; i < 20; i++) await createCompany('Société ' + i);
  assert.equal((await restore(restoreInput())).status, 409); assert.equal(count('business_companies'), 20);
  assert.equal(count('business_recoveries'), 0);
});

test('Recovery handles maximum catalogue size in bounded JSON chunks and does not truncate', async () => {
  const value = backup();
  value.products = Array.from({length: 1000}, (_, i) => ({...product('SKU-' + i), description: 'x'.repeat(1500), quantity: i, archived: false}));
  value.contacts = Array.from({length: 1000}, (_, i) => ({...contact('Contact ' + i, i % 2 ? 'supplier' : 'customer'), notes: 'y'.repeat(1500), archived: Boolean(i % 3)}));
  const created = await ok(restore(restoreInput(value)));
  assert.equal(count('business_products'), 1000); assert.equal(count('business_contacts'), 1000); assert.equal(count('business_stock_movements'), 999);
  const writeBatch = fixture.batches[0]; assert(writeBatch.length < 50);
  for (const statement of writeBatch) for (const arg of statement.args) if (typeof arg === 'string') assert(Buffer.byteLength(arg) <= 200_000);
  const exported = await ok(readBackup(created.companyId));
  assert.equal(exported.products.length, 1000); assert.equal(exported.contacts.length, 1000);
  assert.equal(exported.products.find(row => row.sku === 'SKU-999').quantity, 999);
  assert.equal(exported.contacts.find(row => row.name === 'Contact 999').notes.length, 1500);
});

test('Recovery supports empty businesses and rejects foreign origins and oversized streamed bodies', async () => {
  const value = backup(); value.products = []; value.contacts = [];
  const empty = await ok(restore(restoreInput(value)));
  assert.equal(count('business_stock_movements'), 0); assert.equal((await ok(readBackup(empty.companyId))).products.length, 0);
  for (const from of [null, 'null', 'https://evil.test']) assert.equal((await recovery.POST(request(restoreInput(), from))).status, 403);
  const stream = new ReadableStream({start(controller) { controller.enqueue(new Uint8Array(4_000_001)); controller.enqueue(new Uint8Array(4_000_000)); controller.close(); }});
  assert.equal((await recovery.POST(new Request(origin + '/api/business/recovery', {method: 'POST', headers: {origin}, body: stream, duplex: 'half'}))).status, 413);
  assert.equal((await recovery.POST(new Request(origin + '/api/business/recovery', {method: 'POST', headers: {origin}, body: '{bad'}))).status, 400);
  assert.equal(count('business_companies'), 1);
});

test('Recovery export rejects oversized UTF-8 snapshots and inconsistent stock instead of producing an unrestorable file', async () => {
  const cid = await createCompany();
  const when = '2026-11-01T10:00:00.000Z';
  const insertProduct = sql.prepare(`INSERT INTO business_products
    (id,company_id,sku,sku_key,name,description,created_at,updated_at)
    VALUES(?,?,?,?,?,?,?,?)`);
  const insertContact = sql.prepare(`INSERT INTO business_contacts
    (id,company_id,kind,name,name_key,notes,created_at,updated_at)
    VALUES(?,?,'customer',?,?,?,?,?)`);
  for (let index = 0; index < 1000; index++) {
    const name = 'RECOVERY-' + index;
    insertProduct.run('p-' + index, cid, name, name, name, '界'.repeat(1500), when, when);
    insertContact.run('c-' + index, cid, name, name, '界'.repeat(1500), when, when);
  }
  const tooLarge = await readBackup(cid);
  assert.equal(tooLarge.status, 413);
  assert.match((await tooLarge.json()).error, /7,5 Mo/);
  assert.equal(count('business_companies'), 1);
  assert.equal(count('business_recoveries'), 0);

  // An inconsistent legacy row must never result in a file rejected by restore.
  sql.exec("UPDATE business_products SET description='',archived=1,quantity=1 WHERE id='p-0';UPDATE business_contacts SET notes='';");
  const invalid = await readBackup(cid);
  assert.equal(invalid.status, 409);
});
