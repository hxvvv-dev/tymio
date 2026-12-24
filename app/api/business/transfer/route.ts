import {ApiError,guard} from '@/lib/tempo-server';
import {readBusinessJson} from '@/lib/business-request';
import {businessTransferCommand,readBusinessTransfer} from '@/lib/business-transfer-server';

export const GET=(request:Request)=>guard(request,async user=>{
 const companyId=new URL(request.url).searchParams.get('companyId');
 if(!companyId||companyId.length>160)throw new ApiError(400,'Choisissez une entreprise valide.');
 return readBusinessTransfer(user,companyId);
});

export const POST=(request:Request)=>guard(request,async user=>{
 if(request.headers.get('origin')!==new URL(request.url).origin)throw new ApiError(403,'Origine non autorisée.');
 return businessTransferCommand(user,await readBusinessJson(request,8192));
});
