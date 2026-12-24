import {authorizedJob} from '@/lib/job-auth';
import {runReminderJobs} from '@/lib/notification-server';
import {ApiError} from '@/lib/tempo-server';
export async function POST(req:Request){if(!await authorizedJob(req))return Response.json({error:'Non autorisé'},{status:401});try{return Response.json(await runReminderJobs(),{headers:{'Cache-Control':'no-store'}});}catch(e){return Response.json({error:e instanceof ApiError?e.message:'Exécution des rappels interrompue.'},{status:e instanceof ApiError?e.status:500});}}
