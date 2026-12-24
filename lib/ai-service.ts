import {env} from 'cloudflare:workers';
import {ApiError,db} from './tempo-server';

export async function claimAiRequest(userId:string){
  const day=new Date().toISOString().slice(0,10);
  for(const [bucket,limit] of [[`user:${userId}:${day}`,40],[`site:${day}`,200]] as const){
    const result=await db().prepare('INSERT INTO ai_usage (bucket,calls) VALUES (?,1) ON CONFLICT(bucket) DO UPDATE SET calls=calls+1 WHERE calls<? RETURNING calls').bind(bucket,limit).first();
    if(!result)throw new ApiError(429,'La limite quotidienne de cette version de Tymio est atteinte. Le calendrier et la saisie manuelle restent disponibles.');
  }
}
export async function providerError(response:Response){
  const data=await response.json().catch(()=>({})) as any;
  const code=data.error?.code,type=data.error?.type;
  if(type==='insufficient_quota'||code==='credit_balance_exhausted'||code==='insufficient_quota')return 'Les crédits API OpenAI sont épuisés. Le propriétaire doit recharger le compte API pour réactiver l’IA.';
  if(response.status===429)return 'Le service IA reçoit trop de demandes. Réessayez dans un instant.';
  if(response.status===401||response.status===403)return 'La connexion au service IA doit être vérifiée par le propriétaire du site.';
  return 'Le service IA est momentanément indisponible.';
}

export function aiModel(advanced=false){const vars=env as unknown as Record<string,string|undefined>;return (advanced?vars.AI_ADVANCED_MODEL:undefined)||vars.AI_DEFAULT_MODEL||vars.OPENAI_MODEL||'gpt-5-mini';}
