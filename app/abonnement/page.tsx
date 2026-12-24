import {getServerI18n} from '@/lib/i18n-server';
import {BillingSettings} from '@/components/billing-settings';
export async function generateMetadata(){const {t}=await getServerI18n();return {title:t('Mon abonnement · Tymio','My subscription · Tymio'),robots:{index:false,follow:false}};}
export default function Page(){return <BillingSettings/>;}
