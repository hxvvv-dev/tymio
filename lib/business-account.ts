import {ApiError,db} from './tempo-server';
/** Retain shared business records; do not silently orphan a company when deleting Auth. */
export async function assertBusinessAccountDeletion(userId:string){
 const company=await db().prepare('SELECT id FROM business_companies WHERE owner_id=? LIMIT 1').bind(userId).first();
 if(company)throw new ApiError(409,'Vous dirigez une entreprise Tymio Business. Transmettez sa direction à un membre depuis les paramètres Business et attendez son acceptation avant de supprimer votre compte. Si vous êtes seul, la clôture doit encore être organisée avec l’éditeur. Votre compte reste accessible.');
}
export function businessAccountCleanupStatements(userId:string){
 const formerId='former-'+crypto.randomUUID();
 return [
  db().prepare("UPDATE business_ownership_transfers SET status='invalidated',resolved_at=? WHERE status='pending' AND (from_user_id=? OR target_user_id=?)").bind(new Date().toISOString(),userId,userId),
  db().prepare("UPDATE business_ownership_transfers SET from_user_id=?,from_name='Ancien membre' WHERE from_user_id=?").bind(formerId,userId),
  db().prepare("UPDATE business_ownership_transfers SET target_user_id=?,target_name='Ancien membre' WHERE target_user_id=?").bind(formerId,userId),
  db().prepare('DELETE FROM business_recoveries WHERE user_id=?').bind(userId),
  db().prepare('DELETE FROM business_members WHERE user_id=?').bind(userId),
  db().prepare("UPDATE business_invitations SET revoked=1,created_by=? WHERE created_by=?").bind(formerId,userId),
  db().prepare('UPDATE business_invitations SET used_by=? WHERE used_by=?').bind(formerId,userId),
  db().prepare("UPDATE business_stock_movements SET actor_id=?,actor_name='Ancien membre' WHERE actor_id=?").bind(formerId,userId),
  db().prepare("UPDATE business_audit SET actor_id=?,actor_name='Ancien membre' WHERE actor_id=?").bind(formerId,userId),
 ];
}
