import {ApiError, db} from './tempo-server';
import {businessLimits, normalizeBusinessKey} from './business-domain';
import {businessRecoveryBackupSchema, businessRecoveryRestoreSchema, recoveryBackupLimitBytes, type BusinessRecoveryBackup, type BusinessRecoveryRestore, type BusinessRecoveryResult} from './business-recovery-domain';
import type {BusinessUser} from './business-server';
import {claimBusinessRequest} from './business-rate-limit';

type RecoveryRecord = {company_id: string; payload_hash: string};
const actorName = (user: BusinessUser) => (user.fullName || user.displayName || 'Utilisateur').slice(0, 160);
const results = <T>(result: D1Result<unknown>) => (result.results || []) as T[];
const textBytes = (text: string) => new TextEncoder().encode(text).byteLength;
const ownerAccess = `EXISTS (
  SELECT 1 FROM business_companies c JOIN business_members m ON m.company_id=c.id
  WHERE c.id=? AND c.owner_id=? AND m.user_id=c.owner_id AND m.role='owner'
    AND NOT EXISTS(SELECT 1 FROM account_deletions d WHERE d.user_id=c.owner_id)
)`;

/** Rights and both datasets are read in the same D1 batch snapshot. */
export async function exportBusinessRecovery(user: BusinessUser, companyId: string): Promise<BusinessRecoveryBackup> {
  const store = db();
  const accessError = () => new ApiError(403, 'Seul le dirigeant peut créer cette sauvegarde de reprise.');
  if (!await store.prepare(`SELECT 1 WHERE ${ownerAccess}`).bind(companyId, user.userId).first()) throw accessError();
  await claimBusinessRequest('export', user.userId, companyId);
  const snapshot = await store.batch([
    store.prepare(`SELECT name,timezone,currency FROM business_companies WHERE id=? AND ${ownerAccess}`)
      .bind(companyId, companyId, user.userId),
    store.prepare(`SELECT sku,name,description,category,barcode,unit,cost_cents AS purchaseCents,
      sale_cents AS saleCents,vat_bps AS vatBps,min_quantity AS minStock,max_quantity AS maxStock,
      quantity,archived FROM business_products WHERE company_id=? AND ${ownerAccess}
      ORDER BY sku_key,id LIMIT ?`).bind(companyId, companyId, user.userId, businessLimits.products + 1),
    store.prepare(`SELECT kind,name,email,phone,address,notes,archived FROM business_contacts
      WHERE company_id=? AND ${ownerAccess} ORDER BY kind,name_key,id LIMIT ?`)
      .bind(companyId, companyId, user.userId, businessLimits.contacts + 1),
  ]);
  const company = results<BusinessRecoveryBackup['company']>(snapshot[0])[0];
  if (!company) throw accessError();
  const products = results<Record<string, unknown>>(snapshot[1]);
  const contacts = results<Record<string, unknown>>(snapshot[2]);
  if (products.length > businessLimits.products || contacts.length > businessLimits.contacts) {
    throw new ApiError(413, 'Le volume dépasse les limites de la sauvegarde de reprise. Aucun fichier incomplet n’a été produit.');
  }
  const parsed = businessRecoveryBackupSchema.safeParse({
    format: 'tymio-business-recovery', schemaVersion: 1, exportedAt: new Date().toISOString(), company,
    products: products.map(row => ({...row, archived: Boolean(row.archived)})),
    contacts: contacts.map(row => ({...row, archived: Boolean(row.archived)})),
  });
  if (!parsed.success) throw new ApiError(409, 'Les données de cette entreprise ne permettent pas de produire une sauvegarde de reprise valide.');
  if (textBytes(JSON.stringify(parsed.data)) > recoveryBackupLimitBytes) {
    throw new ApiError(413, 'Cette sauvegarde dépasse 7,5 Mo. Aucun fichier partiel n’a été produit.');
  }
  return parsed.data;
}

async function payloadHash(input: BusinessRecoveryRestore) {
  // Zod produces a stable field order. The request ID scopes a retry, not its content.
  const bytes = new TextEncoder().encode(JSON.stringify({name: input.name, backup: input.backup}));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

async function previousRecovery(userId: string, requestId: string) {
  return db().prepare('SELECT company_id,payload_hash FROM business_recoveries WHERE user_id=? AND request_id=?')
    .bind(userId, requestId).first<RecoveryRecord>();
}

async function replayRecovery(userId: string, previous: RecoveryRecord, hash: string): Promise<BusinessRecoveryResult> {
  if (previous.payload_hash !== hash) throw new ApiError(409, 'Cette demande de restauration a déjà été utilisée avec un autre contenu.');
  const accessible = await db().prepare(`SELECT c.id FROM business_companies c
    JOIN business_members m ON m.company_id=c.id WHERE c.id=? AND m.user_id=?
    AND NOT EXISTS(SELECT 1 FROM account_deletions d WHERE d.user_id IN (m.user_id,c.owner_id))`)
    .bind(previous.company_id, userId).first();
  if (!accessible) throw new ApiError(403, 'L’entreprise restaurée n’est plus accessible à ce compte.');
  return {ok: true, companyId: previous.company_id, replayed: true};
}

/** Keep each bound string well below the D1 row/string limit; one atomic batch
 * still owns the entire restore, independent of the number of JSON chunks. */
function jsonChunks(rows: Record<string, unknown>[]) {
  const chunks: string[] = [];
  let current: string[] = [], size = 2;
  for (const row of rows) {
    const json = JSON.stringify(row), rowSize = textBytes(json) + 1;
    if (size + rowSize > 200_000 && current.length) {
      chunks.push('[' + current.join(',') + ']'); current = []; size = 2;
    }
    current.push(json); size += rowSize;
  }
  if (current.length) chunks.push('[' + current.join(',') + ']');
  return chunks;
}

export async function restoreBusinessRecovery(user: BusinessUser, body: unknown): Promise<BusinessRecoveryResult> {
  const input = businessRecoveryRestoreSchema.parse(body), store = db();
  if (textBytes(JSON.stringify(input.backup)) > recoveryBackupLimitBytes) throw new ApiError(413, 'La sauvegarde dépasse 7,5 Mo.');
  if (await store.prepare('SELECT 1 FROM account_deletions WHERE user_id=?').bind(user.userId).first()) {
    throw new ApiError(403, 'La suppression de ce compte est en cours.');
  }
  const hash = await payloadHash(input), previous = await previousRecovery(user.userId, input.requestId);
  if (previous) return replayRecovery(user.userId, previous, hash);

  const companyId = crypto.randomUUID(), now = new Date().toISOString();
  const owner = actorName(user);
  const gate = 'EXISTS(SELECT 1 FROM business_recoveries WHERE user_id=? AND request_id=? AND company_id=?)';
  const gateArgs = [user.userId, input.requestId, companyId];
  const statements = [
    store.prepare(`INSERT INTO business_companies(id,owner_id,name,name_key,timezone,currency,created_at,updated_at)
      SELECT ?,?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM account_deletions WHERE user_id=?)
      AND (SELECT COUNT(*) FROM business_members WHERE user_id=?)<?
      AND NOT EXISTS(SELECT 1 FROM business_recoveries WHERE user_id=? AND request_id=?)`)
      .bind(companyId, user.userId, input.name, normalizeBusinessKey(input.name), input.backup.company.timezone,
        'EUR', now, now, user.userId, user.userId, businessLimits.companiesPerUser, user.userId, input.requestId),
    store.prepare(`INSERT INTO business_members(company_id,user_id,name,role,joined_at)
      SELECT ?,?,?,'owner',? WHERE changes()>0`).bind(companyId, user.userId, owner, now),
    store.prepare(`INSERT INTO business_recoveries(user_id,request_id,company_id,payload_hash,created_at)
      SELECT ?,?,?,?,? WHERE changes()>0`).bind(user.userId, input.requestId, companyId, hash, now),
  ];
  const products = input.backup.products.map(product => ({...product, id: crypto.randomUUID(), skuKey: normalizeBusinessKey(product.sku)}));
  for (const chunk of jsonChunks(products)) {
    statements.push(store.prepare(`INSERT INTO business_products(id,company_id,sku,sku_key,name,description,category,barcode,
      unit,cost_cents,sale_cents,vat_bps,min_quantity,max_quantity,quantity,archived,created_at,updated_at)
      SELECT json_extract(value,'$.id'),?,json_extract(value,'$.sku'),json_extract(value,'$.skuKey'),
        json_extract(value,'$.name'),json_extract(value,'$.description'),json_extract(value,'$.category'),
        json_extract(value,'$.barcode'),json_extract(value,'$.unit'),json_extract(value,'$.purchaseCents'),
        json_extract(value,'$.saleCents'),json_extract(value,'$.vatBps'),json_extract(value,'$.minStock'),
        json_extract(value,'$.maxStock'),json_extract(value,'$.quantity'),json_extract(value,'$.archived'),?,?
      FROM json_each(?) WHERE ${gate}`).bind(companyId, now, now, chunk, ...gateArgs));
  }
  const contacts = input.backup.contacts.map(contact => ({...contact, id: crypto.randomUUID(), nameKey: normalizeBusinessKey(contact.name)}));
  for (const chunk of jsonChunks(contacts)) {
    statements.push(store.prepare(`INSERT INTO business_contacts(id,company_id,kind,name,name_key,email,phone,address,notes,archived,created_at,updated_at)
      SELECT json_extract(value,'$.id'),?,json_extract(value,'$.kind'),json_extract(value,'$.name'),
        json_extract(value,'$.nameKey'),json_extract(value,'$.email'),json_extract(value,'$.phone'),
        json_extract(value,'$.address'),json_extract(value,'$.notes'),json_extract(value,'$.archived'),?,?
      FROM json_each(?) WHERE ${gate}`).bind(companyId, now, now, chunk, ...gateArgs));
  }
  statements.push(
    store.prepare(`INSERT INTO business_stock_movements(id,company_id,product_id,delta,quantity_after,reason,actor_id,actor_name,product_name,sku,request_id,created_at)
      SELECT 'recovery-'||id,company_id,id,quantity,quantity,?,?,?,name,sku,?||':'||id,?
      FROM business_products WHERE company_id=? AND quantity>0 AND ${gate}`)
      .bind('Stock initial issu d’une sauvegarde de reprise du ' + input.backup.exportedAt + '.', user.userId, owner,
        input.requestId, now, companyId, ...gateArgs),
    store.prepare(`INSERT INTO business_audit(id,company_id,actor_id,actor_name,action,entity_type,entity_id,detail,request_id,created_at)
      SELECT ?,?,?,?,'company.restored','company',?,?,?,? WHERE ${gate}`)
      .bind(crypto.randomUUID(), companyId, user.userId, owner, companyId,
        `Reprise depuis « ${input.backup.company.name} » (${input.backup.exportedAt}) : ${products.length} produit(s), ${contacts.length} contact(s). Nouvelle entreprise, stock initial importé. Aucun ancien accès ni historique transplanté.`,
        input.requestId, now, ...gateArgs),
  );

  try {
    const result = await store.batch(statements);
    if (!result[0].meta.changes) {
      const replay = await previousRecovery(user.userId, input.requestId);
      if (replay) return replayRecovery(user.userId, replay, hash);
      throw new ApiError(409, 'La restauration n’a pas été créée : limite de vingt entreprises atteinte ou compte indisponible.');
    }
    return {ok: true, companyId};
  } catch (error) {
    if (error instanceof ApiError) throw error;
    const message = error instanceof Error ? error.message : String(error);
    if (/UNIQUE constraint|SQLITE_CONSTRAINT_UNIQUE/.test(message)) {
      const replay = await previousRecovery(user.userId, input.requestId);
      if (replay) return replayRecovery(user.userId, replay, hash);
      throw new ApiError(409, 'Une entreprise porte déjà ce nom. Choisissez un nouveau nom ; aucune donnée n’a été restaurée.');
    }
    if (/constraint failed|SQLITE_CONSTRAINT/.test(message)) throw new ApiError(409, 'Cette sauvegarde ne peut pas être restaurée. Aucune donnée n’a été ajoutée.');
    throw error;
  }
}
