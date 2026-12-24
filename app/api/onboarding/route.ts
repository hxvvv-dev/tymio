import {z} from 'zod';
import {guard,ApiError} from '@/lib/tempo-server';
import {productAccess} from '@/lib/billing-server';
import {onboardingTrack,onboardingSteps,onboardingStepAllowed} from '@/lib/onboarding';
import {readOnboarding,writeOnboarding} from '@/lib/onboarding-store';

const command=z.object({action:z.enum(['start','progress','dismiss','complete','hide_checklist','show_checklist']),expectedTrack:z.enum(['free','paid']),step:z.enum(onboardingSteps).optional()}).strict().refine(value=>value.action!=='progress'||!!value.step,{message:'Choisissez une étape de la visite.'});
export const GET=(req:Request)=>guard(req,async user=>readOnboarding(user.userId,onboardingTrack(await productAccess(user.userId))));
export const POST=(req:Request)=>guard(req,async user=>{
 if(req.headers.get('origin')!==new URL(req.url).origin)throw new ApiError(403,'Origine non autorisée.');
 let body:unknown;try{body=await req.json();}catch{throw new ApiError(400,'Demande invalide.');}
 const input=command.parse(body),access=await productAccess(user.userId),track=onboardingTrack(access);
 if(input.expectedTrack!==track)throw new ApiError(409,'Votre offre a changé. Actualisez votre espace pour reprendre la visite.');
 if(input.step&&!onboardingStepAllowed(input.step,access))throw new ApiError(400,'Cette étape ne fait pas partie des fonctions de votre offre.');
 return writeOnboarding(user.userId,track,input.action,input.step);
});
