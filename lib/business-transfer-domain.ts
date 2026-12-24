import {z} from 'zod';

export const businessTransferDurationMs=48*60*60*1000;
const id=z.string().min(1).max(160);

export const businessTransferCommandSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('request'),companyId:id,targetUserId:id,companyVersion:z.number().int().positive(),requestId:z.string().uuid()}).strict(),
 z.object({action:z.literal('accept'),companyId:id,transferId:id}).strict(),
 z.object({action:z.literal('decline'),companyId:id,transferId:id}).strict(),
 z.object({action:z.literal('cancel'),companyId:id,transferId:id}).strict(),
]);
export type BusinessTransferCommand=z.infer<typeof businessTransferCommandSchema>;
export type BusinessTransfer={
 id:string;
 companyId:string;
 fromUserId:string;
 fromName:string;
 targetUserId:string;
 targetName:string;
 companyVersion:number;
 status:'pending';
 createdAt:string;
 expiresAt:string;
};
export type BusinessTransferState={transfer:BusinessTransfer|null};
export type BusinessTransferResult={ok:true;companyId:string;transferId:string;replayed?:true};
