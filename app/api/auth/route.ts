import {authConfig,supabaseServer} from '@/lib/supabase/server';
import {authReturnPath} from '@/lib/auth-return';
import {readLimitedRequestText} from '@/lib/request-body';
import {ApiError} from '@/lib/tempo-server';
import {z} from 'zod';
const input=z.object({next:z.string().max(300).optional(),action:z.enum(['login','signup','reset','password','logout','profile','oauth']),email:z.string().email().max(254).optional(),password:z.string().min(12).max(128).optional(),name:z.string().trim().min(1).max(80).optional(),provider:z.enum(['google','apple']).optional()});
export async function GET(){const c=authConfig();return Response.json({ready:c.ready,pilot:!c.enabled,google:c.ready&&c.google,apple:c.ready&&c.apple},{headers:{'Cache-Control':'no-store'}});}
export async function POST(req:Request){
 const origin=new URL(req.url).origin;if(req.headers.get('origin')!==origin)return Response.json({error:'Origine non autorisée.'},{status:403});
 try{
  const parsed=input.safeParse(JSON.parse(await readLimitedRequestText(req,16*1024)));if(!parsed.success)return Response.json({error:'Vérifiez les informations. Le mot de passe doit contenir au moins 12 caractères.'},{status:400});
  const d=parsed.data,c=authConfig(),next=authReturnPath(d.next),callback=origin+'/auth/callback?next='+encodeURIComponent(next);if(!c.ready)return Response.json({error:'Les comptes Tymio ne sont pas encore activés. Votre calendrier pilote reste accessible.'},{status:503});
  const client=await supabaseServer();let result;
  switch(d.action){
   case 'login':if(!d.email||!d.password)throw new Error('missing');result=await client.auth.signInWithPassword({email:d.email,password:d.password});break;
   case 'signup':if(!d.email||!d.password||!d.name)throw new Error('missing');result=await client.auth.signUp({email:d.email,password:d.password,options:{data:{full_name:d.name},emailRedirectTo:callback}});break;
   case 'reset':if(!d.email)throw new Error('missing');await client.auth.resetPasswordForEmail(d.email,{redirectTo:origin+'/auth/callback?next=/connexion?mode=password'});return Response.json({message:'Si un compte correspond à cette adresse, un lien de réinitialisation vous sera envoyé.'});
   case 'logout':result=await client.auth.signOut();break;
   case 'profile':case 'password':{
    const {data:{user},error}=await client.auth.getUser();if(error||!user)return Response.json({error:'Connectez-vous pour modifier votre compte.'},{status:401});
    if(d.action==='password'&&!d.password||d.action==='profile'&&!d.name)throw new Error('missing');
    result=await client.auth.updateUser(d.action==='password'?{password:d.password}:{data:{full_name:d.name}});break;
   }
   case 'oauth':{
    if(!d.provider||!c[d.provider])return Response.json({error:'Ce fournisseur de connexion n’est pas activé.'},{status:400});
    result=await client.auth.signInWithOAuth({provider:d.provider,options:{redirectTo:callback,skipBrowserRedirect:true}});
    if(!result.error)return Response.json({url:result.data.url});break;
   }
  }
  if(result?.error)return Response.json({error:d.action==='login'?'Adresse, mot de passe ou confirmation d’e-mail à vérifier.':'Cette action n’a pas abouti. Réessayez dans quelques instants.'},{status:400});
  return Response.json({message:d.action==='signup'?'Vérifiez votre boîte mail pour confirmer votre inscription.':'Action effectuée.',redirect:d.action==='login'?next:d.action==='password'?'/' :d.action==='logout'?'/connexion':undefined},{headers:{'Cache-Control':'no-store'}});
 }catch(error){
  if(error instanceof ApiError)return Response.json({error:error.message},{status:error.status,headers:{'Cache-Control':'no-store'}});
  return Response.json({error:'Impossible de terminer cette action. Vérifiez vos informations et réessayez.'},{status:400});
 }
}
