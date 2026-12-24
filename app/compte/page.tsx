import {getServerI18n} from '@/lib/i18n-server';
import {AccountSettings} from '@/components/account-settings';
import '../account-polish.css';
export async function generateMetadata(){const {t}=await getServerI18n();return {title:t('Mon compte · Tymio','My account · Tymio'),robots:{index:false,follow:false}};}
export default function Page(){return <AccountSettings/>;}
