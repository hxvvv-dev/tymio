import {guard,ApiError} from '@/lib/tempo-server';
import {businessCommand,exportBusiness,readBusinessState} from '@/lib/business-server';
import {readBusinessJson} from '@/lib/business-request';

export const GET=(request:Request)=>guard(request,async user=>{
 const params=new URL(request.url).searchParams,companyId=params.get('companyId')||undefined;
 if(companyId&&companyId.length>160)throw new ApiError(400,'Entreprise invalide.');
 if(params.get('export')==='1'){if(!companyId)throw new ApiError(400,'Choisissez une entreprise.');return exportBusiness(user,companyId);}
 return readBusinessState(user,companyId);
});

export const POST=(request:Request)=>guard(request,async user=>{
 if(request.headers.get('origin')!==new URL(request.url).origin)throw new ApiError(403,'Origine non autorisée.');
 return businessCommand(user,await readBusinessJson(request));
});
