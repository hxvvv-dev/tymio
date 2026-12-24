import {createServerClient} from '@supabase/ssr';
import {cookies} from 'next/headers';
import {env} from 'cloudflare:workers';
export function authConfig(){
 const vars=env as unknown as Record<string,string|undefined>;
 const provider=vars.TYMIO_AUTH_PROVIDER||vars.TEMPO_AUTH_PROVIDER;
 const enabled=!!provider;
 const url=vars.SUPABASE_URL,key=vars.SUPABASE_PUBLISHABLE_KEY;
 return {enabled,url,key,ready:provider==='supabase'&&!!url&&!!key,google:vars.SUPABASE_GOOGLE_ENABLED==='true',apple:vars.SUPABASE_APPLE_ENABLED==='true'};
}
export async function supabaseServer(){
 const config=authConfig();if(!config.ready)throw new Error('La connexion par compte Tymio n’est pas encore configurée.');
 const jar=await cookies();
 return createServerClient(config.url!,config.key!,{cookies:{getAll:()=>jar.getAll(),setAll:values=>{for(const {name,value,options} of values)jar.set(name,value,{...options,sameSite:'lax',secure:config.url!.startsWith('https:')});}}});
}
