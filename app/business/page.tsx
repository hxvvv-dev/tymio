import {getServerI18n} from '@/lib/i18n-server';
import {BusinessWorkspace} from '@/components/business-workspace';
import './business.css';
import './business-premium.css';
import './business-glass.css';
import './business-sidebar.css';

export async function generateMetadata(){
 const {t}=await getServerI18n();
 return {
  title:t('Tymio Business — Votre entreprise, en clair.'),
  description:t('Produits, stocks et relations commerciales dans un espace de travail partagé.'),
  robots:{index:false,follow:false},
 };
}

export default function BusinessPage(){return <BusinessWorkspace/>;}
