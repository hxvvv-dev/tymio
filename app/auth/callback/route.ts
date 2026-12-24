import {authReturnPath} from '@/lib/auth-return';
import {supabaseServer} from '@/lib/supabase/server';
export async function GET(req:Request){
 const url=new URL(req.url),code=url.searchParams.get('code');
 const next=authReturnPath(url.searchParams.get('next'));
 if(code){try{const client=await supabaseServer();const {error}=await client.auth.exchangeCodeForSession(code);if(!error)return Response.redirect(new URL(next,url.origin));}catch{}}
 return Response.redirect(new URL('/connexion?error=callback',url.origin));
}
