import {guard,ApiError} from '@/lib/tempo-server';
import {readDocumentWithOcr} from '@/lib/mail-ocr';
export async function POST(req:Request){return guard(req,async u=>{const body=await req.json() as any;if(typeof body.id!=='string'||body.id.length>160||body.consent!==true)throw new ApiError(400,'Autorisez l’analyse du document avant de continuer.');return readDocumentWithOcr(u.userId,body.id);});}
