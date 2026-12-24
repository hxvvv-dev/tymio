import {z} from 'zod';
import {guard, ApiError} from '@/lib/tempo-server';
import {readBusinessJson} from '@/lib/business-request';
import {recoveryBodyLimitBytes} from '@/lib/business-recovery-domain';
import {exportBusinessRecovery, restoreBusinessRecovery} from '@/lib/business-recovery-server';

export const GET = (request: Request) => guard(request, async user => {
  const companyId = z.string().min(1).max(160).parse(new URL(request.url).searchParams.get('companyId'));
  return exportBusinessRecovery(user, companyId);
});

export const POST = (request: Request) => guard(request, async user => {
  if (request.headers.get('origin') !== new URL(request.url).origin) throw new ApiError(403, 'Origine non autorisée.');
  return restoreBusinessRecovery(user, await readBusinessJson(request, recoveryBodyLimitBytes));
});
