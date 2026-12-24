import {accountDeletionReady,deleteOwnAccount} from '@/lib/account-deletion';
import {ApiError} from '@/lib/tempo-server';
import {authConfig,supabaseServer} from '@/lib/supabase/server';
const headers={'Cache-Control':'private, no-store','Vary':'Cookie'};
export async function GET(){
 if(!authConfig().ready)return Response.json({error:'Les comptes Tymio ne sont pas encore activés.'},{status:503,headers});
 try{
  const client=await supabaseServer();
  const {data:{user},error}=await client.auth.getUser();
  if(error||!user)return Response.json({error:'Connectez-vous pour consulter votre compte.'},{status:401,headers});
  return Response.json({deletionReady:accountDeletionReady(),account:{id:user.id,email:user.email||'',name:typeof user.user_metadata.full_name==='string'?user.user_metadata.full_name:'',emailConfirmed:!!user.email_confirmed_at,createdAt:user.created_at}},{headers});
 }catch{return Response.json({error:'Le compte est momentanément indisponible.'},{status:503,headers});}
}

export async function DELETE(req:Request){if(req.headers.get('origin')!==new URL(req.url).origin)return Response.json({error:'Origine non autorisée.'},{status:403,headers});try{const b=await req.json() as {confirmation?:string};if(b.confirmation!=='SUPPRIMER MON COMPTE')throw new ApiError(400,'Confirmation de suppression requise.');return Response.json(await deleteOwnAccount(),{headers});}catch(e){return Response.json({error:e instanceof ApiError?e.message:'Suppression momentanément indisponible.'},{status:e instanceof ApiError?e.status:503,headers});}}
