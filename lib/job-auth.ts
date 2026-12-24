import {env} from 'cloudflare:workers';
export async function authorizedJob(req:Request){
 const expected=(env as unknown as Record<string,string>).TYMIO_JOB_TOKEN,supplied=req.headers.get('authorization')?.replace(/^Bearer /,'');if(!expected||!supplied||supplied.length>500)return false;
 const bytes=new TextEncoder(),[a,b]=await Promise.all([crypto.subtle.digest('SHA-256',bytes.encode(expected)),crypto.subtle.digest('SHA-256',bytes.encode(supplied))]);let mismatch=0;new Uint8Array(a).forEach((v,i)=>{mismatch|=v^new Uint8Array(b)[i];});return mismatch===0;
}
