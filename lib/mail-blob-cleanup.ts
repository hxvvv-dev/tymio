/** Private R2 namespace only. Listing also catches interrupted uploads without metadata. */
export async function purgeMailObjects(store:Pick<R2Bucket,'list'|'delete'>,prefix:string){
 if(!/^mail\/[a-f0-9]{64}\/$/.test(prefix))throw new Error('invalid_mail_namespace');
 let cursor:string|undefined;
 do{
  const page=await store.list({prefix,limit:1000,...(cursor?{cursor}:{})});
  const keys=page.objects.map(o=>o.key);
  if(keys.some(k=>!k.startsWith(prefix)))throw new Error('unexpected_mail_namespace');
  if(keys.length)await store.delete(keys);
  cursor=page.truncated?page.cursor:undefined;
 }while(cursor);
}
