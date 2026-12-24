import {guard,ApiError} from '@/lib/tempo-server';
import {syncMailboxPage} from '@/lib/mail-sync';
export async function POST(req:Request){return guard(req,async u=>{const b=await req.json() as any;if(typeof b.id!=='string'||b.id.length>160)throw new ApiError(400,'Boîte e-mail invalide.');return syncMailboxPage(u.userId,b.id);});}
