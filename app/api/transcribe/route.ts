import {getRequestLocale} from '@/lib/locale';
import {mailAccess} from '@/lib/mail-server';
import {claimAiRequest,providerError} from '@/lib/ai-service';
import {env} from 'cloudflare:workers';
import {guard,ApiError} from '@/lib/tempo-server';
export async function POST(req:Request){return guard(req,async u=>{if(!(await mailAccess(u.userId)).allowed)throw new ApiError(403,'La transcription Mio est incluse dans Pro.');if(!env.OPENAI_API_KEY)throw new ApiError(503,'Connectez le service IA pour utiliser la transcription sur ce navigateur.');const form=await req.formData();const file=form.get('file');if(!(file instanceof File)||file.size>20*1024*1024)throw new ApiError(400,'Enregistrement invalide ou trop long.');await claimAiRequest(u.userId);const body=new FormData();body.set('file',file);body.set('model','gpt-4o-mini-transcribe');body.set('language',getRequestLocale(req));const r=await fetch('https://api.openai.com/v1/audio/transcriptions',{method:'POST',headers:{Authorization:`Bearer ${env.OPENAI_API_KEY}`},body,signal:AbortSignal.timeout(45000)});if(!r.ok)throw new ApiError(503,await providerError(r));const result=await r.json() as any;return {text:result.text};});}
