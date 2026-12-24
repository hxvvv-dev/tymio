import {guard} from '@/lib/tempo-server';
import {billingAdmin} from '@/lib/billing-server';
export const GET=(request:Request)=>guard(request,u=>billingAdmin(u.userId));
