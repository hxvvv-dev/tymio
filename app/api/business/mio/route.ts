import {getRequestLocale} from '@/lib/locale';
import {z} from 'zod';
import {guard,ApiError} from '@/lib/tempo-server';
import {readBusinessMioState} from '@/lib/business-server';
import {businessMioReply} from '@/lib/business-mio';
import {readBusinessJson} from '@/lib/business-request';
const input=z.object({companyId:z.string().min(1).max(160),message:z.string().trim().min(1).max(2000)}).strict();
export const POST=(req:Request)=>guard(req,async user=>{
 if(req.headers.get('origin')!==new URL(req.url).origin)throw new ApiError(403,'Origine non autorisée.');
 const body=await readBusinessJson(req,4096);
 const command=input.parse(body),state=await readBusinessMioState(user,command.companyId);
 return businessMioReply(state,command.message,new Date(),getRequestLocale(req));
});
