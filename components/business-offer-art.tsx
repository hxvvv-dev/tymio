import {getServerI18n} from '@/lib/i18n-server';
import {ArrowDownRight, Package, ShieldCheck, Truck, UserRound} from 'lucide-react';
import '@/app/offer-business-art.css';

type BusinessFeatureKind = 'stock' | 'contacts' | 'team';

export async function BusinessFeatureArt({kind}:{kind:BusinessFeatureKind}) {
  const {t} = await getServerI18n();
  return <div className={`business-feature-art business-feature-art--${kind}`} aria-hidden="true">
    {kind === 'stock' && <div className="bfa-board">
      <div className="bfa-header"><Package size={15}/><strong>{t('Boîte kraft')}</strong><span className="bfa-warning"><ArrowDownRight size={12}/> {t('Stock bas')}</span></div>
      <div className="bfa-stock-values"><span><b>6</b> {t('unités en stock')}</span><span>{t('Seuil 12')}</span></div>
      <div className="bfa-meter"><span/><i/></div>
    </div>}
    {kind === 'contacts' && <div className="bfa-board">
      <div className="bfa-contact-row"><span className="bfa-row-icon"><UserRound size={15}/></span><strong>Studio Lune</strong><small>{t('Client')}</small></div>
      <div className="bfa-contact-row"><span className="bfa-row-icon"><Truck size={15}/></span><strong>Maison Papier</strong><small>{t('Fournisseur')}</small></div>
    </div>}
    {kind === 'team' && <div className="bfa-board">
      <div className="bfa-header"><ShieldCheck size={15}/><strong>{t('Accès de l’équipe')}</strong></div>
      <div className="bfa-member-row"><span className="bfa-avatar">CL</span><strong>Camille</strong><small>{t('Dirigeant')}</small></div>
      <div className="bfa-member-row"><span className="bfa-avatar">AM</span><strong>Alex</strong><small>{t('Responsable')}</small></div>
    </div>}
  </div>;
}
