import {env} from 'cloudflare:workers';
import {db,ApiError} from './tempo-server';
import {mailAccess} from './mail-server';
import {mailReady} from './mail-providers';
import {syncMailboxPage} from './mail-sync';
export async function runMailJobs(){
 if((env as unknown as Record<string,string>).TYMIO_SCHEDULER_ENABLED!=='true')throw new ApiError(503,'Planificateur non configuré.');
 // Oldest attempt first: failures and long initial scans cannot starve other mailboxes.
 const boxes=await db().prepare('SELECT id,user_id,provider FROM mailboxes WHERE connected=1 AND enabled=1 AND lease_until<? AND last_attempt < CASE WHEN cursor IS NOT NULL THEN ? ELSE ? END ORDER BY last_attempt,id LIMIT 20').bind(Date.now(),Date.now()-60000,Date.now()-15*60000).all<{id:string;user_id:string;provider:'gmail'|'outlook'}>();
 let processed=0,added=0,failed=0,tooLarge=0;
 for(const box of boxes.results){
 if(!mailReady(box.provider)||!(await mailAccess(box.user_id)).allowed||await db().prepare('SELECT user_id FROM account_deletions WHERE user_id=?').bind(box.user_id).first()){await db().prepare('UPDATE mailboxes SET last_attempt=? WHERE id=? AND user_id=?').bind(Date.now(),box.id,box.user_id).run();continue;}
 try{const result=await syncMailboxPage(box.user_id,box.id,Date.now()+20000);processed++;added+=result.added;tooLarge+=result.tooLarge;}catch{failed++;}
 break;
 }
 return {processed,added,failed,tooLarge};
}
