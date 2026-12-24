import {createClient} from '@supabase/supabase-js';
import {env} from 'cloudflare:workers';
import {ApiError} from '../tempo-server';
export function postgresRuntime(){const v=env as unknown as Record<string,string|undefined>;return (v.TYMIO_DATA_PROVIDER||v.TEMPO_DATA_PROVIDER)==='supabase';}
export function supabaseService(){
 const v=env as unknown as Record<string,string|undefined>;
 if(!v.SUPABASE_URL||!v.SUPABASE_SECRET_KEY)throw new ApiError(503,'Le service de données doit encore être configuré.');
 return createClient(v.SUPABASE_URL,v.SUPABASE_SECRET_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
}
export function supabaseUserId(id:string){if(!/^supabase:[a-f0-9-]{36}$/i.test(id))throw new ApiError(503,'Ce compte doit être migré avant activation.');return id.slice(9);}
