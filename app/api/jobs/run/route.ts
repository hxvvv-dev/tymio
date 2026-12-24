import {runDailyJobs} from '@/lib/daily-server';
import {authorizedJob} from '@/lib/job-auth';
import {runReminderJobs} from '@/lib/notification-server';
import {runMailJobs} from '@/lib/mail-jobs';
export async function POST(req:Request){if(!await authorizedJob(req))return Response.json({error:'Non autorisé'},{status:401});
 const results=await Promise.allSettled([runReminderJobs(),runMailJobs(),runDailyJobs()]);return Response.json({daily:results[2].status==='fulfilled'?results[2].value:{error:'daily_job_failed'},reminders:results[0].status==='fulfilled'?results[0].value:{error:'reminder_job_failed'},mail:results[1].status==='fulfilled'?results[1].value:{error:'mail_job_failed'}},{status:results.some(r=>r.status==='rejected')?503:200,headers:{'Cache-Control':'no-store'}});
}
