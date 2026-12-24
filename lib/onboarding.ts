import type {ProductAccess} from './tempo-types';

export const onboardingVersion=1;
export const onboardingSteps=['welcome','calendar','mio','groups','documents','ready'] as const;
export type OnboardingStep=typeof onboardingSteps[number];
export type OnboardingTrack='free'|'paid';
export type OnboardingState={track:OnboardingTrack;status:'new'|'started'|'dismissed'|'completed';step:OnboardingStep;checklistHidden:boolean};
export type OnboardingAction='start'|'progress'|'dismiss'|'complete'|'hide_checklist'|'show_checklist';
export function onboardingTrack(access:Pick<ProductAccess,'paid'>):OnboardingTrack{return access.paid?'paid':'free';}
export function initialOnboarding(track:OnboardingTrack):OnboardingState{return {track,status:'new',step:'welcome',checklistHidden:false};}
export function onboardingStepAllowed(step:OnboardingStep,access:Pick<ProductAccess,'ai'|'tasks'|'mailDocuments'>){return step==='mio'?access.ai||access.tasks:step==='documents'?access.mailDocuments:true;}
export function subscriptionConfirmed(access:{paid:boolean;status:string}){return access.paid&&['active','trialing'].includes(access.status);}
