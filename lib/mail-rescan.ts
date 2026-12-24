import {z} from 'zod';
import {db,ApiError} from './tempo-server';
import {requireMail,claimMailRequest,accessToken,encrypt,decrypt,ingestMail} from './mail-server';
import {documentExists} from './mail-document-store';
import {mailReady,initialPage,listMail,rawMail,type MailProvider} from './mail-providers';
import {mailScanWindow} from './mail-window';
import {MailMessageTooLarge} from './mail-message-size';
const resumeSchema=z.object({id:z.string().max(160),page:z.string().max(12000),offset:z.number().int().min(0).max(10),expires:z.number().int()}).strict();
/** Manual, one-page rescan. Never deletes mail_seen or changes the incremental checkpoint. */
export async function rescanMailbox(userId:string,input:{id:string;confirm:boolean;months?:unknown;since?:unknown;until?:unknown;cursor?:string},deadline=Date.now()+20000){
 await requireMail(userId);if(input.confirm!==true)throw new ApiError(400,'Confirmez le réexamen des anciens messages.');
 if(!input.id||input.id.length>160)throw new ApiError(400,'Boîte e-mail invalide.');
 let resume:z.infer<typeof resumeSchema>|null=null;let window:ReturnType<typeof mailScanWindow>|undefined;
 if(input.cursor){try{resume=resumeSchema.parse(await decrypt(input.cursor,'mail-rescan:'+userId));if(resume.id!==input.id||resume.expires<Date.now())throw new Error('expired');}catch{throw new ApiError(400,'La reprise a expiré ou est invalide. Relancez le réexamen.');}}
 else{try{window=mailScanWindow({months:input.months,since:input.since,until:input.until});}catch(e){throw new ApiError(400,(e as Error).message);}}
 await claimMailRequest(userId,'sync');
 const lease=crypto.randomUUID(),now=Date.now();const box=await db().prepare('UPDATE mailboxes SET lease=?,lease_until=? WHERE id=? AND user_id=? AND connected=1 AND enabled=1 AND lease_until<? RETURNING *').bind(lease,now+600000,input.id,userId,now).first<any>();
 if(!box)throw new ApiError(409,'La boîte est indisponible ou une analyse est déjà en cours.');
 try{
  const provider=box.provider as MailProvider;if(!mailReady(provider))throw new ApiError(503,'Cette connexion e-mail doit encore être configurée.');
  const token=await accessToken(box),page=resume?.page||initialPage(provider,window!.since,window!.until);const batch=await listMail(provider,token,page);if(!Array.isArray(batch.messages)||batch.messages.length>10)throw new ApiError(502,'Réponse de messagerie invalide.');
  let added=0,duplicate=0,ignored=0,tooLarge=0,offset=resume?.offset||0;
  for(;offset<batch.messages.length;offset++){
   if(Date.now()>=deadline)break;
   const id=batch.messages[offset]?.id;if(typeof id!=='string'||id.length>1000)throw new ApiError(502,'Identifiant de message invalide.');
   // Includes tombstones in D1 and PostgreSQL: user-deleted documents stay deleted.
   if(await documentExists(userId,box.id,id)){duplicate++;continue;}
   try{
    const result=await ingestMail(userId,box.id,id,await rawMail(provider,token,id));added+=result.added;duplicate+=result.duplicate;ignored+=result.ignored;
   }catch(error){
    if(!(error instanceof MailMessageTooLarge))throw error;
    tooLarge++;
   }
   await db().prepare('INSERT OR IGNORE INTO mail_seen(user_id,mailbox_id,message_id,processed_at) VALUES(?,?,?,?)').bind(userId,box.id,id,new Date().toISOString()).run();
  }
  const partial=offset<batch.messages.length,nextPage=partial?page:batch.next;
  const cursor=nextPage?await encrypt({id:box.id,page:nextPage,offset:partial?offset:0,expires:resume?.expires||Date.now()+3600000},'mail-rescan:'+userId):null;
  return {added,duplicate,ignored,tooLarge,more:!!cursor,cursor};
 }finally{await db().prepare('UPDATE mailboxes SET lease=NULL,lease_until=0 WHERE id=? AND user_id=? AND lease=?').bind(box.id,userId,lease).run();}
}
