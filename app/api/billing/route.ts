import {guard,ApiError} from '@/lib/tempo-server';
import {billingState,startCheckout,startPortal} from '@/lib/billing-server';
export const GET=(request:Request)=>guard(request,u=>billingState(u.userId));
export const POST=(request:Request)=>guard(request,async u=>{
 if(request.headers.get('origin')!==new URL(request.url).origin)throw new ApiError(403,'Origine non autorisée.');
 let input;try{input=await request.json() as {action?:string;interval?:string;plan?:unknown};}catch{throw new ApiError(400,'Demande invalide.');}
 if(!input||typeof input!=='object'||Array.isArray(input))throw new ApiError(400,'Demande invalide.');
 if(input.plan!==undefined&&input.plan!=='premium'&&input.plan!=='pro')throw new ApiError(400,'Offre invalide.');
 if(input.action==='portal')return startPortal(u.userId);
 if(input.action==='checkout'&&(input.interval==='month'||input.interval==='year')){
  if(input.plan==='premium')throw new ApiError(409,'Les nouvelles souscriptions passent par l’offre Tymio Pro.');
  return startCheckout(u,input.interval,'pro');
 }
 throw new ApiError(400,'Choisissez un abonnement mensuel ou annuel.');
});
