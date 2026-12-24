import {getServerI18n} from '@/lib/i18n-server';
import {AccountAccess} from '@/components/account-access';
import '../account-polish.css';
export async function generateMetadata(){const {t}=await getServerI18n();return {title:t('Votre compte · Tymio','Your account · Tymio'),robots:{index:false,follow:false}};}
export default function Page(){return <AccountAccess/>;}
