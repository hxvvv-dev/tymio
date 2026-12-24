import {billingPolicy} from './saas-plans';

export function pilotTrialDays(variables: Record<string, string | undefined>, userId: string) {
  const pilotUserId = variables.TYMIO_PRO_PILOT_USER_ID || variables.TEMPO_PRO_PILOT_USER_ID;
  if (variables.TYMIO_COMMERCIAL_OPEN !== 'true' && pilotUserId && pilotUserId === userId && variables.TYMIO_PILOT_TRIAL_DAYS === '14') {
    return 14;
  }
  return billingPolicy.trialDays;
}
