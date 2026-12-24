import {db} from './tempo-server';
import {initialOnboarding,onboardingVersion,type OnboardingAction,type OnboardingState,type OnboardingStep,type OnboardingTrack} from './onboarding';

export async function readOnboarding(userId:string,track:OnboardingTrack):Promise<OnboardingState>{
 const row=await db().prepare('SELECT status,step,checklist_hidden FROM onboarding_progress WHERE user_id=? AND track=? AND version=?').bind(userId,track,onboardingVersion).first<{status:OnboardingState['status'];step:OnboardingStep;checklist_hidden:number}>();
 return row?{track,status:row.status,step:row.step,checklistHidden:!!row.checklist_hidden}:initialOnboarding(track);
}
export async function writeOnboarding(userId:string,track:OnboardingTrack,action:OnboardingAction,step?:OnboardingStep){
 const store=db(),now=new Date().toISOString();
 await store.prepare("INSERT OR IGNORE INTO onboarding_progress(user_id,track,version,status,step,checklist_hidden,updated_at) VALUES(?,?,?,'new','welcome',0,?)").bind(userId,track,onboardingVersion,now).run();
 const key=[now,userId,track,onboardingVersion];
 if(action==='hide_checklist'||action==='show_checklist')await store.prepare('UPDATE onboarding_progress SET checklist_hidden=?,updated_at=? WHERE user_id=? AND track=? AND version=?').bind(action==='hide_checklist'?1:0,...key).run();
 else if(action==='start')await store.prepare("UPDATE onboarding_progress SET status='started',step=?,updated_at=? WHERE user_id=? AND track=? AND version=?").bind(step||'welcome',...key).run();
 else if(action==='progress')await store.prepare("UPDATE onboarding_progress SET status='started',step=?,updated_at=? WHERE user_id=? AND track=? AND version=? AND status IN ('new','started')").bind(step!,...key).run();
 else if(action==='dismiss')await store.prepare("UPDATE onboarding_progress SET status='dismissed',step=COALESCE(?,step),updated_at=? WHERE user_id=? AND track=? AND version=? AND status<>'completed'").bind(step||null,...key).run();
 else if(action==='complete')await store.prepare("UPDATE onboarding_progress SET status='completed',step='ready',updated_at=? WHERE user_id=? AND track=? AND version=?").bind(...key).run();
 return readOnboarding(userId,track);
}
