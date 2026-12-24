import {ApiError,db} from './tempo-server';
import {postgresRuntime,supabaseService,supabaseUserId} from './supabase/service';
import {bucket,objectKey} from './mail-server';
import type {MailDocument} from './mail-domain';

type StoredDocument={id:string;mailboxId:string;messageId:string;received:string;data:Record<string,any>;files:MailDocument['files'];deleted?:boolean};
const selection='id,data,received_at,deleted,tymio_document_files(sha256,name,size,mime)';
function check(error:any){if(error)throw new ApiError(error.code==='PT402'?402:error.code==='PT403'?403:503,'Le stockage des documents est momentanément indisponible.');}
function fromPg(row:any):StoredDocument{return {id:row.id,mailboxId:row.data.mailboxId||'import',messageId:row.data.messageId||'',received:row.received_at,data:row.data,deleted:row.deleted,files:(row.tymio_document_files||[]).map((f:any)=>({hash:f.sha256,name:f.name,size:f.size,mime:f.mime}))};}
export async function documentExists(userId:string,mailboxId:string,messageId:string){
 if(postgresRuntime()){const {data,error}=await supabaseService().from('tymio_documents').select('id').eq('user_id',supabaseUserId(userId)).eq('provider_message_id',JSON.stringify([mailboxId,messageId])).maybeSingle();check(error);return !!data;}
 return !!await db().prepare('SELECT id FROM mail_documents WHERE user_id=? AND mailbox_id=? AND message_id=?').bind(userId,mailboxId,messageId).first();
}
export async function documentRows(userId:string):Promise<StoredDocument[]>{
 if(postgresRuntime()){const {data,error}=await supabaseService().from('tymio_documents').select(selection).eq('user_id',supabaseUserId(userId)).eq('deleted',false).order('received_at',{ascending:false}).limit(1000);check(error);return (data||[]).map(fromPg);}
 const rows=(await db().prepare('SELECT id,mailbox_id,message_id,received,data FROM mail_documents WHERE user_id=? AND deleted=0 ORDER BY received DESC LIMIT 1000').bind(userId).all<any>()).results;
 const files=(await db().prepare('SELECT f.* FROM mail_files f JOIN mail_documents d ON d.id=f.document_id WHERE d.user_id=? AND d.deleted=0').bind(userId).all<any>()).results;
 return rows.map(r=>({id:r.id,mailboxId:r.mailbox_id,messageId:r.message_id,received:r.received,data:JSON.parse(r.data),files:files.filter(f=>f.document_id===r.id).map(({hash,name,size,mime})=>({hash,name,size,mime}))}));
}
export async function documentRow(userId:string,id:string,includeDeleted=false):Promise<StoredDocument|null>{
 if(postgresRuntime()){let query=supabaseService().from('tymio_documents').select(selection).eq('user_id',supabaseUserId(userId)).eq('id',id);if(!includeDeleted)query=query.eq('deleted',false);const {data,error}=await query.maybeSingle();check(error);return data?fromPg(data):null;}
 const row=await db().prepare('SELECT * FROM mail_documents WHERE id=? AND user_id=?'+(includeDeleted?'':' AND deleted=0')).bind(id,userId).first<any>();if(!row)return null;
 const files=(await db().prepare('SELECT hash,name,size,mime FROM mail_files WHERE document_id=?').bind(id).all<MailDocument['files'][number]>()).results;return {id,mailboxId:row.mailbox_id,messageId:row.message_id,received:row.received,data:JSON.parse(row.data),files,deleted:!!row.deleted};
}
// Caller owns the per-user mail write lease. Metadata and file references commit together.
export async function storeDocument(userId:string,doc:StoredDocument){
 if(postgresRuntime()){const files=await Promise.all(doc.files.map(async f=>({...f,storage_path:await objectKey(userId,f.hash)})));const {data,error}=await supabaseService().rpc('tymio_document_store',{owner_id:supabaseUserId(userId),payload:{...doc,files,providerMessageId:JSON.stringify([doc.mailboxId,doc.messageId])}});check(error);return data as {added:number;duplicate:number;ignored:number};}
 const results=await db().batch([db().prepare('INSERT OR IGNORE INTO mail_documents(id,user_id,mailbox_id,message_id,received,data,deleted) VALUES(?,?,?,?,?,?,0)').bind(doc.id,userId,doc.mailboxId,doc.messageId,doc.received,JSON.stringify(doc.data)),...doc.files.map(f=>db().prepare('INSERT OR IGNORE INTO mail_files(document_id,hash,name,size,mime) SELECT ?,?,?,?,? WHERE EXISTS(SELECT 1 FROM mail_documents WHERE id=?)').bind(doc.id,f.hash,f.name,f.size,f.mime,doc.id))]);return {added:results[0].meta.changes?1:0,duplicate:results[0].meta.changes?0:1,ignored:0};
}
export async function updateDocumentData(userId:string,id:string,data:Record<string,any>){
 if(postgresRuntime()){const result=await supabaseService().from('tymio_documents').update({data}).eq('user_id',supabaseUserId(userId)).eq('id',id).eq('deleted',false).select('id');check(result.error);if(!result.data?.length)throw new ApiError(404,'Document introuvable.');return;}
 const r=await db().prepare('UPDATE mail_documents SET data=? WHERE id=? AND user_id=? AND deleted=0').bind(JSON.stringify(data),id,userId).run();if(!r.meta.changes)throw new ApiError(404,'Document introuvable.');
}
export async function removeDocument(userId:string,id:string){
 const doc=await documentRow(userId,id,true);if(!doc)throw new ApiError(404,'Document introuvable.');
 if(postgresRuntime()){const r=await supabaseService().from('tymio_documents').update({deleted:true,data:{}}).eq('id',id).eq('user_id',supabaseUserId(userId));check(r.error);}else await db().prepare("UPDATE mail_documents SET deleted=1,data='{}' WHERE id=? AND user_id=?").bind(id,userId).run();
 // Keep references on tombstones until blob cleanup succeeds: a retry can finish safely.
 for(const file of doc.files){let used:boolean;
  if(postgresRuntime()){const r=await supabaseService().from('tymio_document_files').select('document_id,tymio_documents!inner(user_id,deleted)').eq('sha256',file.hash).eq('tymio_documents.user_id',supabaseUserId(userId)).eq('tymio_documents.deleted',false).limit(1);check(r.error);used=!!r.data?.length;}
  else used=!!await db().prepare('SELECT 1 FROM mail_files f JOIN mail_documents d ON d.id=f.document_id WHERE d.user_id=? AND f.hash=? AND d.deleted=0 LIMIT 1').bind(userId,file.hash).first();
  if(!used)await bucket().delete(await objectKey(userId,file.hash));
 }
 if(postgresRuntime()){const r=await supabaseService().from('tymio_document_files').delete().eq('document_id',id);check(r.error);}else await db().prepare('DELETE FROM mail_files WHERE document_id=?').bind(id).run();
 return {ok:true};
}
