import {ApiError,db} from './tempo-server';
import {businessCommandSchema,businessLimits,businessRoles,normalizeBusinessKey,permissionsFor,validateStockThresholds,type BusinessCommand,type BusinessCompany,type BusinessContact,type BusinessPermission,type BusinessProduct,type BusinessProductFields,type BusinessContactFields,type BusinessResult,type BusinessRole,type BusinessState} from './business-domain';
import {claimBusinessRequest} from './business-rate-limit';

export type BusinessUser={userId:string;displayName?:string;fullName?:string|null};
const stamp=()=>new Date().toISOString();
const actor=(u:BusinessUser)=>(u.fullName||u.displayName||'Utilisateur').slice(0,160);
const allowed=(permission:BusinessPermission)=>businessRoles.filter(r=>permissionsFor(r).includes(permission));
const literals=(roles:readonly string[])=>roles.map(r=>`'${r}'`).join(',');
function permitted(permission:BusinessPermission){return `EXISTS(SELECT 1 FROM business_members permission_member JOIN business_companies permission_company ON permission_company.id=permission_member.company_id WHERE permission_member.company_id=? AND permission_member.user_id=? AND permission_member.role IN (${literals(allowed(permission))}) AND NOT EXISTS(SELECT 1 FROM account_deletions deletion WHERE deletion.user_id IN (permission_member.user_id,permission_company.owner_id)))`;}
function contactPermission(kind:'customer'|'supplier'){return permitted(kind==='supplier'?'products.write':'contacts.write');}
const rows=<T>(result:D1Result<unknown>)=>(result.results||[]) as T[];
function company(row:any):BusinessCompany{return {id:row.id,name:row.name,timezone:row.timezone,currency:'EUR',role:row.role,version:row.version,createdAt:row.created_at};}
function product(row:any):BusinessProduct{return {id:row.id,sku:row.sku,name:row.name,description:row.description,category:row.category,barcode:row.barcode,unit:row.unit,purchaseCents:row.cost_cents,saleCents:row.sale_cents,vatBps:row.vat_bps,minStock:row.min_quantity,maxStock:row.max_quantity,quantity:row.quantity,version:row.version,archived:!!row.archived,updatedAt:row.updated_at};}
function contact(row:any):BusinessContact{return {id:row.id,kind:row.kind,name:row.name,email:row.email,phone:row.phone,address:row.address,notes:row.notes,version:row.version,archived:!!row.archived,updatedAt:row.updated_at};}
const membershipJoin='FROM business_companies c JOIN business_members m ON m.company_id=c.id WHERE m.user_id=? AND NOT EXISTS(SELECT 1 FROM account_deletions deletion WHERE deletion.user_id IN (m.user_id,c.owner_id))';

/** One D1 read batch gives a consistent tenant/permission snapshot, including
 * cost redaction. No account-wide calendar membership grants Business access. */
export async function readBusinessState(user:BusinessUser,companyId?:string,fullHistory=false):Promise<BusinessState>{
 const store=db(),list=store.prepare('SELECT c.*,m.role '+membershipJoin+' ORDER BY c.name,c.id').bind(user.userId);
 const empty:BusinessState={user:{id:user.userId,name:actor(user)},companies:[],company:null,permissions:[],products:[],contacts:[],members:[],invitations:[],movements:[],audit:[],limits:businessLimits};
 if(!companyId){empty.companies=rows<any>(await list.all()).map(company);return empty;}
 const key=[companyId,user.userId],historyLimit=fullHistory?10001:100;
 const result=await store.batch([
  list,
  store.prepare('SELECT c.*,m.role '+membershipJoin+' AND c.id=?').bind(user.userId,companyId),
  store.prepare(`SELECT p.*,CASE WHEN m.role IN ('owner','manager','accountant') THEN p.cost_cents ELSE NULL END AS visible_cost FROM business_products p JOIN business_members m ON m.company_id=p.company_id WHERE p.company_id=? AND m.user_id=? ORDER BY p.archived,p.name,p.id LIMIT ?`).bind(...key,businessLimits.products),
  store.prepare("SELECT p.* FROM business_contacts p JOIN business_members m ON m.company_id=p.company_id WHERE p.company_id=? AND m.user_id=? AND (m.role IN ('owner','manager','accountant') OR (m.role='sales' AND p.kind='customer')) ORDER BY p.archived,p.name,p.id LIMIT ?").bind(...key,businessLimits.contacts),
  store.prepare(`SELECT user_id,name,role,joined_at FROM business_members WHERE company_id=? AND ${permitted('team.manage')} ORDER BY joined_at,user_id LIMIT ?`).bind(companyId,...key,businessLimits.members),
  store.prepare(`SELECT id,role,expires_at,created_at FROM business_invitations WHERE company_id=? AND revoked=0 AND used_by IS NULL AND expires_at>? AND ${permitted('team.manage')} ORDER BY created_at DESC LIMIT 100`).bind(companyId,stamp(),...key),
  store.prepare(`SELECT id,product_id,product_name,sku,delta,quantity_after,reason,actor_name,created_at FROM business_stock_movements WHERE company_id=? AND ${permitted('products.read')} ORDER BY created_at DESC,id DESC LIMIT ?`).bind(companyId,...key,historyLimit),
  store.prepare(`SELECT id,action,entity_type,entity_id,detail,actor_name,created_at FROM business_audit WHERE company_id=? AND ${permitted('audit.read')} ORDER BY created_at DESC,id DESC LIMIT ?`).bind(companyId,...key,historyLimit),
 ]);
 const selected=rows<any>(result[1])[0];if(!selected)throw new ApiError(403,'Cet espace entreprise n’est pas accessible.');
 return {...empty,companies:rows<any>(result[0]).map(company),company:company(selected),permissions:permissionsFor(selected.role),products:rows<any>(result[2]).map(r=>product({...r,cost_cents:r.visible_cost})),contacts:rows<any>(result[3]).map(contact),members:rows<any>(result[4]).map(r=>({userId:r.user_id,name:r.name,role:r.role,joinedAt:r.joined_at})),invitations:rows<any>(result[5]).map(r=>({id:r.id,role:r.role,expiresAt:r.expires_at,createdAt:r.created_at})),movements:rows<any>(result[6]).map(r=>({id:r.id,productId:r.product_id,productName:r.product_name,sku:r.sku,delta:r.delta,quantityAfter:r.quantity_after,reason:r.reason,actorName:r.actor_name,createdAt:r.created_at})),audit:rows<any>(result[7]).map(r=>({id:r.id,action:r.action,entityType:r.entity_type,entityId:r.entity_id,detail:r.detail,actorName:r.actor_name,createdAt:r.created_at}))};
}

async function requirePermission(userId:string,companyId:string,permission:BusinessPermission){
 const row=await db().prepare(`SELECT m.role FROM business_members m JOIN business_companies c ON c.id=m.company_id WHERE m.company_id=? AND m.user_id=? AND NOT EXISTS(SELECT 1 FROM account_deletions deletion WHERE deletion.user_id IN (m.user_id,c.owner_id))`).bind(companyId,userId).first<{role:BusinessRole}>();
 if(!row||!permissionsFor(row.role).includes(permission))throw new ApiError(403,'Votre rôle ne permet pas cette action dans cette entreprise.');return row.role;
}

export async function readBusinessMioState(user: BusinessUser, companyId: string) {
 await requirePermission(user.userId,companyId,'products.read');
 await claimBusinessRequest('mio',user.userId,companyId);
 return readBusinessState(user,companyId);
}
function audit(user:BusinessUser,companyId:string,action:string,entityType:string,entityId:string,detail:string,when:string,condition='changes()>0',conditionArgs:unknown[]=[]){
 return db().prepare(`INSERT INTO business_audit(id,company_id,actor_id,actor_name,action,entity_type,entity_id,detail,created_at) SELECT ?,?,?,?,?,?,?,?,? WHERE ${condition}`).bind(crypto.randomUUID(),companyId,user.userId,actor(user),action,entityType,entityId,detail,when,...conditionArgs);
}
async function execute(statements:D1PreparedStatement[],conflict='La fiche a changé ou la limite a été atteinte. Actualisez puis réessayez.'){
 const results=await db().batch(statements);if(!results[0].meta.changes)throw new ApiError(409,conflict);return results;
}
function validateProduct(input:BusinessProductFields){if(!validateStockThresholds(input))throw new ApiError(400,'Le stock maximum doit être supérieur ou égal au minimum.');}
const productColumns='id,company_id,sku,sku_key,name,description,category,barcode,unit,cost_cents,sale_cents,vat_bps,min_quantity,max_quantity,created_at,updated_at';
function productValues(id:string,cid:string,p:BusinessProductFields,now:string){return [id,cid,p.sku,normalizeBusinessKey(p.sku),p.name,p.description,p.category,p.barcode,p.unit,p.purchaseCents,p.saleCents,p.vatBps,p.minStock,p.maxStock,now,now];}
const contactColumns='id,company_id,kind,name,name_key,email,phone,address,notes,created_at,updated_at';
function contactValues(id:string,cid:string,c:BusinessContactFields,now:string){return [id,cid,c.kind,c.name,normalizeBusinessKey(c.name),c.email,c.phone,c.address,c.notes,now,now];}
async function hash(value:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value))),b=>b.toString(16).padStart(2,'0')).join('');}

export async function businessCommand(user:BusinessUser,body:unknown):Promise<BusinessResult>{
 const input=businessCommandSchema.parse(body);
 try{return await performCommand(user,input);}catch(error){
  if(error instanceof ApiError)throw error;
  const message=error instanceof Error?error.message:String(error);
  if(/UNIQUE constraint|SQLITE_CONSTRAINT_UNIQUE/.test(message))throw new ApiError(409,'Une fiche avec cette référence ou ce nom existe déjà. Aucune modification effectuée.');
  if(/constraint failed|SQLITE_CONSTRAINT/.test(message))throw new ApiError(409,'Les données ne permettent pas cette opération. Aucune modification effectuée.');
  throw error;
 }
}

async function performCommand(user:BusinessUser,input:BusinessCommand):Promise<BusinessResult>{
 const store=db(),now=stamp();
 if(await store.prepare('SELECT 1 FROM account_deletions WHERE user_id=?').bind(user.userId).first())throw new ApiError(403,'La suppression de ce compte est en cours.');
 if(input.action==='create_company'){
  const id=crypto.randomUUID();
  await execute([
   store.prepare('INSERT INTO business_companies(id,owner_id,name,name_key,timezone,created_at,updated_at) SELECT ?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM business_members WHERE user_id=?)<? AND NOT EXISTS(SELECT 1 FROM account_deletions WHERE user_id=?)').bind(id,user.userId,input.name,normalizeBusinessKey(input.name),input.timezone,now,now,user.userId,businessLimits.companiesPerUser,user.userId),
   store.prepare("INSERT INTO business_members(company_id,user_id,name,role,joined_at) SELECT ?,?,?,'owner',? WHERE changes()>0").bind(id,user.userId,actor(user),now),
   audit(user,id,'company.created','company',id,'Création de l’entreprise « '+input.name+' ».',now),
  ],'Vous avez atteint la limite de vingt entreprises.');return {ok:true,companyId:id};
 }
 if(input.action==='join'){
  const tokenHash=await hash(input.code),inv=await store.prepare('SELECT id,company_id,used_by FROM business_invitations WHERE token_hash=?').bind(tokenHash).first<{id:string;company_id:string;used_by:string|null}>();
  if(!inv)throw new ApiError(404,'Cette invitation est invalide ou n’est plus disponible.');
  if(inv.used_by===user.userId){await requirePermission(user.userId,inv.company_id,'products.read');return {ok:true,companyId:inv.company_id,replayed:true};}
  await execute([
   store.prepare("INSERT OR IGNORE INTO business_members(company_id,user_id,name,role,joined_at) SELECT i.company_id,?,?,i.role,? FROM business_invitations i WHERE i.id=? AND i.revoked=0 AND i.used_by IS NULL AND i.expires_at>? AND EXISTS(SELECT 1 FROM business_members owner WHERE owner.company_id=i.company_id AND owner.user_id=i.created_by AND owner.role='owner') AND NOT EXISTS(SELECT 1 FROM account_deletions d WHERE d.user_id IN (?,i.created_by)) AND (SELECT COUNT(*) FROM business_members WHERE company_id=i.company_id)<? AND (SELECT COUNT(*) FROM business_members WHERE user_id=?)<?").bind(user.userId,actor(user),now,inv.id,now,user.userId,businessLimits.members,user.userId,businessLimits.companiesPerUser),
   store.prepare('UPDATE business_invitations SET used_by=?,used_at=? WHERE id=? AND changes()>0').bind(user.userId,now,inv.id),
   audit(user,inv.company_id,'member.joined','member',user.userId,'Un collaborateur a rejoint l’entreprise.',now),
  ],'Invitation expirée, utilisée ou révoquée, compte déjà membre ou limite atteinte.');return {ok:true,companyId:inv.company_id};
 }
 const cid=input.companyId,key=[cid,user.userId];
 if(input.action==='delete_company'){
  await requirePermission(user.userId,cid,'company.manage');
  // Recheck ownership, version and confirmation in the same statement.
  // Foreign keys cascade only to records belonging to this company.
  await execute([store.prepare(`DELETE FROM business_companies
   WHERE id=? AND owner_id=? AND version=? AND name=?
   AND ${permitted('company.manage')}`).bind(cid,user.userId,input.version,input.confirmation,...key)],
   'Le nom ou les droits ont changé. Actualisez la page et vérifiez le nom de l’entreprise.');
  return {ok:true};
 }
 if(input.action==='save_company'){
  await requirePermission(user.userId,cid,'company.manage');
  await execute([store.prepare(`UPDATE business_companies SET name=?,name_key=?,timezone=?,version=version+1,updated_at=? WHERE id=? AND version=? AND ${permitted('company.manage')}`).bind(input.name,normalizeBusinessKey(input.name),input.timezone,now,cid,input.version,...key),audit(user,cid,'company.updated','company',cid,'Préférences de l’entreprise modifiées.',now)]);
 }else if(input.action==='save_product'){
  await requirePermission(user.userId,cid,'products.write');validateProduct(input.product);const p=input.product,id=input.id||crypto.randomUUID();
  if(!input.id&&input.version!==0)throw new ApiError(409,'La version d’une nouvelle fiche doit être zéro.');
  const write=input.id?store.prepare(`UPDATE business_products SET sku=?,sku_key=?,name=?,description=?,category=?,barcode=?,unit=?,cost_cents=?,sale_cents=?,vat_bps=?,min_quantity=?,max_quantity=?,version=version+1,updated_at=? WHERE id=? AND company_id=? AND version=? AND ${permitted('products.write')}`).bind(p.sku,normalizeBusinessKey(p.sku),p.name,p.description,p.category,p.barcode,p.unit,p.purchaseCents,p.saleCents,p.vatBps,p.minStock,p.maxStock,now,id,cid,input.version,...key):store.prepare(`INSERT INTO business_products(${productColumns}) SELECT ${Array(16).fill('?').join(',')} WHERE ${permitted('products.write')} AND (SELECT COUNT(*) FROM business_products WHERE company_id=?)<?`).bind(...productValues(id,cid,p,now),...key,cid,businessLimits.products);
  await execute([write,audit(user,cid,input.id?'product.updated':'product.created','product',id,(input.id?'Modification':'Création')+' de '+p.sku+' · '+p.name+'.',now)]);
 }else if(input.action==='archive_product'){
  await requirePermission(user.userId,cid,'products.write');
  await execute([store.prepare(`UPDATE business_products SET archived=?,version=version+1,updated_at=? WHERE id=? AND company_id=? AND version=? AND (?=0 OR quantity=0) AND ${permitted('products.write')}`).bind(Number(input.archived),now,input.id,cid,input.version,Number(input.archived),...key),audit(user,cid,input.archived?'product.archived':'product.restored','product',input.id,input.archived?'Produit archivé.':'Produit réactivé.',now)],'Le produit a changé ou son stock n’est pas nul. Un produit en stock ne peut pas être archivé.');
 }else if(input.action==='stock'){
  await requirePermission(user.userId,cid,'stock.write');
  const previous=await store.prepare('SELECT product_id,delta,reason,actor_id FROM business_stock_movements WHERE company_id=? AND request_id=?').bind(cid,input.requestId).first<any>();
  const same=(r:any)=>r.product_id===input.productId&&r.delta===input.delta&&r.reason===input.reason&&r.actor_id===user.userId;
  if(previous){if(!same(previous))throw new ApiError(409,'Cette opération a déjà été utilisée avec des données différentes.');return {ok:true,companyId:cid,replayed:true};}
  const movementId=crypto.randomUUID();
  const result=await store.batch([
   store.prepare(`UPDATE business_products SET quantity=quantity+?,version=version+1,updated_at=? WHERE id=? AND company_id=? AND version=? AND archived=0 AND quantity+? BETWEEN 0 AND 1000000 AND ${permitted('stock.write')} AND NOT EXISTS(SELECT 1 FROM business_stock_movements WHERE company_id=? AND request_id=?)`).bind(input.delta,now,input.productId,cid,input.version,input.delta,...key,cid,input.requestId),
   store.prepare('INSERT INTO business_stock_movements(id,company_id,product_id,delta,quantity_after,reason,actor_id,actor_name,product_name,sku,request_id,created_at) SELECT ?,company_id,id,?,quantity,?,?,?,name,sku,?,? FROM business_products WHERE id=? AND company_id=? AND changes()>0').bind(movementId,input.delta,input.reason,user.userId,actor(user),input.requestId,now,input.productId,cid),
   audit(user,cid,'stock.moved','product',input.productId,(input.delta>0?'+':'')+input.delta+' unité(s) · '+input.reason,now),
  ]);
  if(!result[0].meta.changes){const replay=await store.prepare('SELECT product_id,delta,reason,actor_id FROM business_stock_movements WHERE company_id=? AND request_id=?').bind(cid,input.requestId).first<any>();if(replay&&same(replay))return {ok:true,companyId:cid,replayed:true};throw new ApiError(409,'Stock insuffisant, produit archivé ou fiche modifiée. Actualisez avant de réessayer.');}
 }else if(input.action==='save_contact'){
  const role=await requirePermission(user.userId,cid,'contacts.write'),c=input.contact,id=input.id||crypto.randomUUID();
  if(c.kind==='supplier'&&!permissionsFor(role).includes('contacts.suppliers'))throw new ApiError(403,'Votre rôle ne permet pas de modifier les fournisseurs.');
  if(!input.id&&input.version!==0)throw new ApiError(409,'La version d’une nouvelle fiche doit être zéro.');
  const oldKindAllowed="(kind='customer' OR EXISTS(SELECT 1 FROM business_members manager WHERE manager.company_id=business_contacts.company_id AND manager.user_id=? AND manager.role IN ('owner','manager')))";
  const write=input.id?store.prepare(`UPDATE business_contacts SET kind=?,name=?,name_key=?,email=?,phone=?,address=?,notes=?,version=version+1,updated_at=? WHERE id=? AND company_id=? AND version=? AND ${oldKindAllowed} AND ${contactPermission(c.kind)}`).bind(c.kind,c.name,normalizeBusinessKey(c.name),c.email,c.phone,c.address,c.notes,now,id,cid,input.version,user.userId,...key):store.prepare(`INSERT INTO business_contacts(${contactColumns}) SELECT ${Array(11).fill('?').join(',')} WHERE ${contactPermission(c.kind)} AND (SELECT COUNT(*) FROM business_contacts WHERE company_id=?)<?`).bind(...contactValues(id,cid,c,now),...key,cid,businessLimits.contacts);
  await execute([write,audit(user,cid,input.id?'contact.updated':'contact.created','contact',id,(input.id?'Modification':'Création')+' de '+c.name+'.',now)]);
 }else if(input.action==='archive_contact'){
  await requirePermission(user.userId,cid,'contacts.write');
  await execute([store.prepare(`UPDATE business_contacts SET archived=?,version=version+1,updated_at=? WHERE id=? AND company_id=? AND version=? AND ${permitted('contacts.write')} AND (kind='customer' OR EXISTS(SELECT 1 FROM business_members manager WHERE manager.company_id=business_contacts.company_id AND manager.user_id=? AND manager.role IN ('owner','manager')))` ).bind(Number(input.archived),now,input.id,cid,input.version,...key,user.userId),audit(user,cid,input.archived?'contact.archived':'contact.restored','contact',input.id,input.archived?'Contact archivé.':'Contact réactivé.',now)]);
 }else if(input.action==='invite'){
  await requirePermission(user.userId,cid,'team.manage');const code=crypto.randomUUID().replaceAll('-','')+crypto.randomUUID().replaceAll('-',''),id=crypto.randomUUID(),expires=new Date(Date.now()+7*86400000).toISOString();
  await execute([store.prepare(`INSERT INTO business_invitations(id,company_id,token_hash,role,created_by,created_at,expires_at) SELECT ?,?,?,?,?,?,? WHERE ${permitted('team.manage')} AND (SELECT COUNT(*) FROM business_members WHERE company_id=?)<? AND (SELECT COUNT(*) FROM business_invitations WHERE company_id=? AND revoked=0 AND used_by IS NULL AND expires_at>?)<100`).bind(id,cid,await hash(code),input.role,user.userId,now,expires,...key,cid,businessLimits.members,cid,now),audit(user,cid,'invitation.created','invitation',id,'Invitation créée pour le rôle '+input.role+'.',now)],'Limite de membres ou d’invitations atteinte.');return {ok:true,companyId:cid,invitationCode:code};
 }else if(input.action==='revoke_invitation'){
  await requirePermission(user.userId,cid,'team.manage');await execute([store.prepare(`UPDATE business_invitations SET revoked=1 WHERE id=? AND company_id=? AND revoked=0 AND used_by IS NULL AND ${permitted('team.manage')}`).bind(input.id,cid,...key),audit(user,cid,'invitation.revoked','invitation',input.id,'Invitation révoquée.',now)]);
 }else if(input.action==='member_role'||input.action==='remove_member'){
  await requirePermission(user.userId,cid,'team.manage');
  const where=`company_id=? AND user_id=? AND role=? AND role<>'owner' AND ${permitted('team.manage')}`;
  const write=input.action==='member_role'?store.prepare(`UPDATE business_members SET role=?,version=version+1 WHERE ${where}`).bind(input.role,cid,input.userId,input.expectedRole,...key):store.prepare(`DELETE FROM business_members WHERE ${where}`).bind(cid,input.userId,input.expectedRole,...key);
  const statements=[write,audit(user,cid,input.action==='member_role'?'member.role_changed':'member.removed','member',input.userId,input.action==='member_role'?'Rôle changé vers '+input.role+'.':'Collaborateur retiré.',now)];
  // Run after the audit so changes() still gates the audit on the membership
  // write. Invalidating permanently also covers a same-instant rejoin.
  if(input.action==='remove_member')statements.push(store.prepare("UPDATE business_ownership_transfers SET status='invalidated',resolved_at=? WHERE company_id=? AND target_user_id=? AND status='pending' AND changes()>0").bind(now,cid,input.userId));
  await execute(statements,'Le rôle a changé ou ce membre ne peut pas être modifié.');
 }else if(input.action==='import_products'||input.action==='import_contacts'){
  await requirePermission(user.userId,cid,'data.import');
  const products=input.action==='import_products',keys=new Set<string>();
  for(const row of input.rows){if(products)validateProduct(row as BusinessProductFields);const key=products?normalizeBusinessKey((row as BusinessProductFields).sku):(row as BusinessContactFields).kind+':'+normalizeBusinessKey(row.name);if(keys.has(key))throw new ApiError(400,'Le fichier contient des références ou des noms en double.');keys.add(key);}
  const table=products?'business_products':'business_contacts',limit=products?businessLimits.products:businessLimits.contacts,importId=crypto.randomUUID();
  const gate=store.prepare(`INSERT INTO business_audit(id,company_id,actor_id,actor_name,action,entity_type,entity_id,detail,created_at) SELECT ?,?,?,?,?,?,?,?,? WHERE ${permitted('data.import')} AND (SELECT COUNT(*) FROM ${table} WHERE company_id=?) + ? <= ?`).bind(importId,cid,user.userId,actor(user),'data.imported',products?'product':'contact',importId,input.rows.length+' fiches importées atomiquement.',now,...key,cid,input.rows.length,limit);
  const inserts=input.rows.map(row=>products?store.prepare(`INSERT INTO business_products(${productColumns}) SELECT ${Array(16).fill('?').join(',')} WHERE EXISTS(SELECT 1 FROM business_audit WHERE id=?)`).bind(...productValues(crypto.randomUUID(),cid,row as BusinessProductFields,now),importId):store.prepare(`INSERT INTO business_contacts(${contactColumns}) SELECT ${Array(11).fill('?').join(',')} WHERE EXISTS(SELECT 1 FROM business_audit WHERE id=?)`).bind(...contactValues(crypto.randomUUID(),cid,row as BusinessContactFields,now),importId));
  await execute([gate,...inserts],'L’import dépasse la limite de fiches de cette entreprise ou vos droits ont changé. Aucune ligne importée.');
 }
 return {ok:true,companyId:cid};
}

/** Full bounded export; fail explicitly instead of silently truncating history. */
export async function exportBusiness(user:BusinessUser,companyId:string){
 await requirePermission(user.userId,companyId,'data.export');
 await claimBusinessRequest('export',user.userId,companyId);
 const state=await readBusinessState(user,companyId,true);if(!state.permissions.includes('data.export'))throw new ApiError(403,'Export non autorisé.');
 if(state.movements.length>10000||state.audit.length>10000)throw new ApiError(413,'L’historique dépasse la limite de cet export. Demandez un export administrateur complet.');
 return {schemaVersion:1,exportedAt:stamp(),company:state.company,products:state.products,contacts:state.contacts,movements:state.movements,audit:state.audit,catalogue:state.products.filter(p=>!p.archived).map(({sku,name,description,category,barcode,unit,purchaseCents,saleCents,vatBps,minStock,maxStock})=>({sku,name,description,category,barcode,unit,purchaseCents,saleCents,vatBps,minStock,maxStock})),contactDirectory:state.contacts.filter(c=>!c.archived).map(({kind,name,email,phone,address,notes})=>({kind,name,email,phone,address,notes}))};
}
