import {ApiError,db} from './tempo-server';
import type {BusinessUser} from './business-server';
import {businessTransferCommandSchema,businessTransferDurationMs,type BusinessTransfer,type BusinessTransferCommand,type BusinessTransferResult,type BusinessTransferState} from './business-transfer-domain';

type TransferRow={
 id:string;company_id:string;from_user_id:string;target_user_id:string;
 from_name:string;target_name:string;company_version:number;target_member_version:number;
 target_joined_at:string;request_id:string;status:string;created_at:string;
 expires_at:string;resolved_at:string|null;resolution_id:string|null;
};
type Membership={owner_id:string;role:string;version:number};
const actor=(user:BusinessUser)=>(user.fullName||user.displayName||'Utilisateur').slice(0,160);
const rows=<T>(result:D1Result<unknown>)=>(result.results||[]) as T[];

// Every mutation repeats these predicates inside the transaction. The early
// membership lookup supplies a useful error; it is never the write authority.
const activeCompany=`EXISTS(SELECT 1 FROM business_companies c
 JOIN business_members owner ON owner.company_id=c.id AND owner.user_id=c.owner_id AND owner.role='owner'
 JOIN business_members target ON target.company_id=c.id AND target.user_id=t.target_user_id AND target.role<>'owner'
 WHERE c.id=t.company_id AND c.owner_id=t.from_user_id AND c.version=t.company_version
 AND target.version=t.target_member_version AND target.joined_at=t.target_joined_at
 AND NOT EXISTS(SELECT 1 FROM account_deletions d WHERE d.user_id IN (c.owner_id,target.user_id)))`;
const membershipSql=`SELECT c.owner_id,c.version,m.role FROM business_companies c
 JOIN business_members m ON m.company_id=c.id
 WHERE c.id=? AND m.user_id=?
 AND NOT EXISTS(SELECT 1 FROM account_deletions d WHERE d.user_id IN (c.owner_id,m.user_id))`;

function publicTransfer(row:TransferRow):BusinessTransfer{
 return {id:row.id,companyId:row.company_id,fromUserId:row.from_user_id,fromName:row.from_name,
  targetUserId:row.target_user_id,targetName:row.target_name,companyVersion:row.company_version,
  status:'pending',createdAt:row.created_at,expiresAt:row.expires_at};
}

export async function readBusinessTransfer(user:BusinessUser,companyId:string):Promise<BusinessTransferState>{
 const result=await db().batch([
  db().prepare(membershipSql).bind(companyId,user.userId),
  db().prepare(`SELECT t.* FROM business_ownership_transfers t
   WHERE t.company_id=? AND t.status='pending' AND t.expires_at>?
   AND (t.from_user_id=? OR t.target_user_id=?) AND ${activeCompany} LIMIT 1`)
   .bind(companyId,new Date().toISOString(),user.userId,user.userId),
 ]);
 if(!rows<Membership>(result[0]).length)throw new ApiError(403,'Cet espace entreprise n’est pas accessible.');
 const transfer=rows<TransferRow>(result[1])[0];
 return {transfer:transfer?publicTransfer(transfer):null};
}

function auditStatement(user:BusinessUser,rowId:string,companyId:string,action:string,detail:string,now:string,condition:string,args:unknown[]){
 return db().prepare(`INSERT INTO business_audit(id,company_id,actor_id,actor_name,action,entity_type,entity_id,detail,created_at)
  SELECT ?,?,?,?,?,?,?,?,? WHERE ${condition}`)
  .bind(crypto.randomUUID(),companyId,user.userId,actor(user),action,'company',rowId,detail,now,...args);
}
const result=(companyId:string,transferId:string,replayed=false):BusinessTransferResult=>({ok:true,companyId,transferId,...(replayed?{replayed:true as const}:{})});

export async function businessTransferCommand(user:BusinessUser,body:unknown):Promise<BusinessTransferResult>{
 const command=businessTransferCommandSchema.parse(body);
 try{return await perform(user,command);}catch(error){
  if(error instanceof ApiError)throw error;
  const message=error instanceof Error?error.message:String(error);
  if(/UNIQUE constraint|SQLITE_CONSTRAINT_UNIQUE/.test(message))throw new ApiError(409,'Une demande existe déjà ou le destinataire dirige déjà une entreprise de ce nom. Actualisez avant de réessayer.');
  if(/constraint failed|SQLITE_CONSTRAINT/.test(message))throw new ApiError(409,'Ce transfert ne peut pas être effectué. Aucun droit n’a été changé.');
  throw error;
 }
}

async function perform(user:BusinessUser,input:BusinessTransferCommand):Promise<BusinessTransferResult>{
 const store=db(),now=new Date().toISOString();
 const membership=await store.prepare(membershipSql).bind(input.companyId,user.userId).first<Membership>();
 if(!membership)throw new ApiError(403,'Cet espace entreprise n’est pas accessible.');
 if(input.action==='request'){
  if(membership.owner_id!==user.userId||membership.role!=='owner')throw new ApiError(403,'Seul le dirigeant peut proposer la transmission.');
  if(input.targetUserId===user.userId)throw new ApiError(400,'Choisissez un autre membre de votre entreprise.');
  if(membership.version!==input.companyVersion)throw new ApiError(409,'L’entreprise a changé. Actualisez avant de proposer la transmission.');
  const previous=await store.prepare('SELECT * FROM business_ownership_transfers WHERE from_user_id=? AND request_id=?').bind(user.userId,input.requestId).first<TransferRow>();
  if(previous)return replayRequest(previous,input,user,now);
  const transferId=crypto.randomUUID(),expires=new Date(Date.parse(now)+businessTransferDurationMs).toISOString();
  const inserted=await store.batch([
   // Stale requests release the one-pending-request slot. This is also scoped
   // to the still-authorized owner, not merely to the earlier lookup.
   store.prepare(`UPDATE business_ownership_transfers AS t
    SET status=CASE WHEN expires_at<=? THEN 'expired' ELSE 'invalidated' END,resolved_at=?
    WHERE t.company_id=? AND t.status='pending' AND (t.expires_at<=? OR NOT (${activeCompany}))
    AND EXISTS(SELECT 1 FROM business_companies c JOIN business_members m ON m.company_id=c.id
     WHERE c.id=t.company_id AND c.owner_id=? AND m.user_id=? AND m.role='owner'
     AND NOT EXISTS(SELECT 1 FROM account_deletions d WHERE d.user_id IN (c.owner_id,m.user_id)))`)
    .bind(now,now,input.companyId,now,user.userId,user.userId),
   store.prepare(`INSERT INTO business_ownership_transfers
    (id,company_id,from_user_id,target_user_id,from_name,target_name,company_version,target_member_version,target_joined_at,request_id,status,created_at,expires_at)
    SELECT ?,c.id,c.owner_id,target.user_id,owner.name,target.name,c.version,target.version,target.joined_at,?,'pending',?,?
    FROM business_companies c
    JOIN business_members owner ON owner.company_id=c.id AND owner.user_id=c.owner_id AND owner.role='owner'
    JOIN business_members target ON target.company_id=c.id AND target.user_id=? AND target.role<>'owner'
    WHERE c.id=? AND c.owner_id=? AND c.version=?
    AND NOT EXISTS(SELECT 1 FROM account_deletions d WHERE d.user_id IN (c.owner_id,target.user_id))
    AND NOT EXISTS(SELECT 1 FROM business_ownership_transfers t WHERE (t.company_id=c.id AND t.status='pending') OR (t.from_user_id=? AND t.request_id=?))`)
    .bind(transferId,input.requestId,now,expires,input.targetUserId,input.companyId,user.userId,input.companyVersion,user.userId,input.requestId),
   auditStatement(user,transferId,input.companyId,'company.transfer_requested','Transmission de direction proposée ; acceptation du destinataire requise.',now,
    'EXISTS(SELECT 1 FROM business_ownership_transfers WHERE id=?)',[transferId]),
  ]);
  if(!inserted[1].meta.changes){
   const concurrent=await store.prepare('SELECT * FROM business_ownership_transfers WHERE from_user_id=? AND request_id=?').bind(user.userId,input.requestId).first<TransferRow>();
   if(concurrent)return replayRequest(concurrent,input,user,now);
   throw new ApiError(409,'Une demande est déjà en cours, le membre n’est plus disponible ou les droits ont changé. Actualisez votre espace.');
  }
  return result(input.companyId,transferId);
 }

 const transfer=await store.prepare('SELECT * FROM business_ownership_transfers WHERE id=? AND company_id=?').bind(input.transferId,input.companyId).first<TransferRow>();
 if(!transfer)throw new ApiError(404,'Cette demande n’est plus disponible.');
 const isTarget=transfer.target_user_id===user.userId,isOwner=transfer.from_user_id===user.userId&&membership.owner_id===user.userId&&membership.role==='owner';
 if(input.action==='cancel'?!isOwner:!isTarget)throw new ApiError(403,'Votre compte ne peut pas répondre à cette demande.');
 if(transfer.status!=='pending'){
  if(input.action==='accept'&&transfer.status==='accepted'&&isTarget&&membership.owner_id===user.userId&&membership.role==='owner'&&membership.version===transfer.company_version+1)return result(input.companyId,transfer.id,true);
  if(input.action==='cancel'&&transfer.status==='cancelled'&&isOwner)return result(input.companyId,transfer.id,true);
  if(input.action==='decline'&&transfer.status==='declined'&&isTarget)return result(input.companyId,transfer.id,true);
  throw new ApiError(409,'Cette demande est déjà résolue ou a expiré. Aucun droit n’a été changé.');
 }
 const operationId=crypto.randomUUID();
 if(input.action==='accept'){
  const accepted=await store.batch([
   store.prepare(`UPDATE business_ownership_transfers AS t SET status='accepted',resolved_at=?,resolution_id=?
    WHERE t.id=? AND t.company_id=? AND t.target_user_id=? AND t.status='pending' AND t.expires_at>? AND ${activeCompany}`)
    .bind(now,operationId,transfer.id,input.companyId,user.userId,now),
   store.prepare(`UPDATE business_companies SET owner_id=?,version=version+1,updated_at=?
    WHERE id=? AND EXISTS(SELECT 1 FROM business_ownership_transfers WHERE id=? AND resolution_id=? AND status='accepted')`)
    .bind(user.userId,now,input.companyId,transfer.id,operationId),
   store.prepare(`UPDATE business_members SET role=CASE WHEN user_id=? THEN 'owner' ELSE 'manager' END,version=version+1
    WHERE company_id=? AND user_id IN (?,?)
    AND EXISTS(SELECT 1 FROM business_ownership_transfers WHERE id=? AND resolution_id=? AND status='accepted')`)
    .bind(user.userId,input.companyId,transfer.from_user_id,user.userId,transfer.id,operationId),
   store.prepare(`UPDATE business_invitations SET revoked=1
    WHERE company_id=? AND revoked=0 AND used_by IS NULL
    AND EXISTS(SELECT 1 FROM business_ownership_transfers WHERE id=? AND resolution_id=? AND status='accepted')`)
    .bind(input.companyId,transfer.id,operationId),
   auditStatement(user,transfer.id,input.companyId,'company.transferred','Transmission acceptée. Le destinataire est dirigeant ; l’ancien dirigeant devient responsable. Les invitations en attente sont révoquées.',now,
    "EXISTS(SELECT 1 FROM business_ownership_transfers WHERE id=? AND resolution_id=? AND status='accepted')",[transfer.id,operationId]),
  ]);
  if(!accepted[0].meta.changes){
   const current=await store.prepare(`SELECT t.status,c.owner_id,c.version FROM business_ownership_transfers t JOIN business_companies c ON c.id=t.company_id
    JOIN business_members m ON m.company_id=c.id AND m.user_id=? AND m.role='owner'
    WHERE t.id=? AND t.target_user_id=? AND NOT EXISTS(SELECT 1 FROM account_deletions d WHERE d.user_id IN (c.owner_id,m.user_id))`)
    .bind(user.userId,transfer.id,user.userId).first<{status:string;owner_id:string;version:number}>();
   if(current?.status==='accepted'&&current.owner_id===user.userId&&current.version===transfer.company_version+1)return result(input.companyId,transfer.id,true);
   throw new ApiError(409,'La demande a expiré, a été annulée ou les informations de l’entreprise ou du membre ont changé. Aucun droit n’a été changé.');
  }
 }else{
  const status=input.action==='cancel'?'cancelled':'declined';
  const changed=await store.batch([
   store.prepare(`UPDATE business_ownership_transfers AS t SET status=?,resolved_at=?,resolution_id=?
    WHERE t.id=? AND t.company_id=? AND t.status='pending' AND t.expires_at>? AND ${activeCompany}
    AND ${input.action==='cancel'?'t.from_user_id=?':'t.target_user_id=?'}`)
    .bind(status,now,operationId,transfer.id,input.companyId,now,user.userId),
   auditStatement(user,transfer.id,input.companyId,input.action==='cancel'?'company.transfer_cancelled':'company.transfer_declined',input.action==='cancel'?'Transmission annulée par le dirigeant.':'Transmission refusée par le destinataire.',now,
    'EXISTS(SELECT 1 FROM business_ownership_transfers WHERE id=? AND resolution_id=?)',[transfer.id,operationId]),
  ]);
  if(!changed[0].meta.changes){
   // Two browser submissions may have read the pending state before either
   // transaction completes. A matching terminal response is a harmless retry.
   const repeated=await store.prepare(`SELECT t.id FROM business_ownership_transfers t
    WHERE t.id=? AND t.company_id=? AND t.status=?
    AND ${input.action==='cancel'?'t.from_user_id=?':'t.target_user_id=?'} AND ${activeCompany}`)
    .bind(transfer.id,input.companyId,status,user.userId).first();
   if(repeated)return result(input.companyId,transfer.id,true);
   throw new ApiError(409,'La demande a changé ou a expiré. Actualisez votre espace.');
  }
 }
 return result(input.companyId,transfer.id);
}

async function replayRequest(row:TransferRow,input:Extract<BusinessTransferCommand,{action:'request'}>,user:BusinessUser,now:string){
 if(row.company_id!==input.companyId||row.target_user_id!==input.targetUserId||row.company_version!==input.companyVersion)throw new ApiError(409,'Cette demande a déjà été utilisée avec des informations différentes.');
 const active=await db().prepare(`SELECT id FROM business_ownership_transfers t WHERE t.id=? AND t.from_user_id=? AND t.status='pending' AND t.expires_at>? AND ${activeCompany}`)
  .bind(row.id,user.userId,now).first();
 if(!active)throw new ApiError(409,'Cette demande est déjà résolue ou a expiré. Actualisez avant d’en créer une autre.');
 return result(input.companyId,row.id,true);
}
