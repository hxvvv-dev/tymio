import {db,ApiError} from './tempo-server';
import {requireMail,accessToken,ingestMail,claimMailRequest} from './mail-server';
import {initialPage,listMail,rawMail,type MailProvider} from './mail-providers';
import {MailMessageTooLarge} from './mail-message-size';
export function completedMailCheckpoint(box:{last_sync:string|null;sync_floor?:string|null},end:string){return !box.last_sync&&box.sync_floor&&box.sync_floor>end?box.sync_floor:end;}
export async function syncMailboxPage(userId:string,id:string,deadline=Infinity){
 await requireMail(userId);if(typeof id!=='string'||id.length>160)throw new ApiError(400,'Boîte e-mail invalide.');await claimMailRequest(userId,'sync');
 const lease=crypto.randomUUID(),now=Date.now();const box=await db().prepare('UPDATE mailboxes SET lease=?,lease_until=?,last_attempt=? WHERE id=? AND user_id=? AND enabled=1 AND connected=1 AND lease_until<? RETURNING *').bind(lease,now+600000,now,id,userId,now).first<any>();
 if(!box)throw new ApiError(409,'La synchronisation est déjà en cours, ou cette boîte est désactivée.');
 let added=0,duplicate=0,ignored=0,tooLarge=0;
 try{
 const provider=box.provider as MailProvider,token=await accessToken(box),end=box.scan_end||new Date().toISOString(),page=box.cursor||initialPage(provider,box.last_sync||box.since,end);await db().prepare('UPDATE mailboxes SET cursor=?,scan_end=? WHERE id=? AND user_id=? AND lease=?').bind(page,end,box.id,userId,lease).run();const result=await listMail(provider,token,page);if(result.messages.length>10)throw new ApiError(502,'La messagerie a retourné trop de messages.');
 for(const m of result.messages){
 if(Date.now()>=deadline)return {added,duplicate,ignored,tooLarge,more:true};
 const existing=await db().prepare('SELECT 1 FROM mail_seen WHERE user_id=? AND mailbox_id=? AND message_id=? UNION ALL SELECT 1 FROM mail_documents WHERE user_id=? AND mailbox_id=? AND message_id=? LIMIT 1').bind(userId,box.id,m.id,userId,box.id,m.id).first();
 if(existing){duplicate++;continue;}
 try{
  const count=await ingestMail(userId,box.id,m.id,await rawMail(provider,token,m.id));added+=count.added;duplicate+=count.duplicate;ignored+=count.ignored;
 }catch(error){
  if(!(error instanceof MailMessageTooLarge))throw error;
  tooLarge++;
 }
 await db().prepare('INSERT OR IGNORE INTO mail_seen(user_id,mailbox_id,message_id,processed_at) VALUES(?,?,?,?)').bind(userId,box.id,m.id,new Date().toISOString()).run();
 }
 await db().prepare('UPDATE mailboxes SET cursor=?,scan_end=?,last_sync=?,sync_floor=?,lease=NULL,lease_until=0,sync_failures=0 WHERE id=? AND user_id=? AND lease=?').bind(result.next,result.next?end:null,result.next?box.last_sync:completedMailCheckpoint(box,end),result.next?box.sync_floor:null,box.id,userId,lease).run();
 return {added,duplicate,ignored,tooLarge,more:!!result.next};
 }catch(e){await db().prepare('UPDATE mailboxes SET sync_failures=sync_failures+1 WHERE id=? AND user_id=? AND lease=?').bind(id,userId,lease).run();throw e;}
 finally{await db().prepare('UPDATE mailboxes SET lease=NULL,lease_until=0 WHERE id=? AND user_id=? AND lease=?').bind(id,userId,lease).run();}
}
