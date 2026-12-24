import {getServerI18n} from '@/lib/i18n-server';
import type {ReactNode} from 'react';
import {
  ArrowDownLeft, ArrowRight, ArrowUpRight, AudioLines, Building2, ContactRound,
  FileJson, History, Package, ShieldCheck, Truck, UserRound, Users,
} from 'lucide-react';
import '@/app/offer-business-scenes.css';

async function SceneExample({variant, title, icon, children}: {
  variant: string;
  title: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  const {t} = await getServerI18n();
  return <div className={`business-scene-art business-scene-art--${variant}`} aria-hidden="true">
    <div className="bsa-heading">
      <span className="bsa-heading-icon">{icon}</span>
      <strong>{title}</strong>
      <span className="bsa-example">{t('Exemple')}</span>
    </div>
    {children}
  </div>;
}

export async function BusinessStockScene() {
  const {t} = await getServerI18n();
  return <SceneExample variant="stock" title={t("Catalogue et stock")} icon={<Package size={18}/>}>
    <div className="bsa-columns">
      <div className="bsa-panel bsa-product">
        <div className="bsa-panel-head"><strong>{t('Boîte kraft')}</strong><small>EMB-014</small></div>
        <span className="bsa-stock-amount"><b>6</b> {t('unités en stock')}</span>
        <div className="bsa-stock-scale"><span/><i/></div>
        <div className="bsa-stock-foot"><span>Minimum 12</span><span className="bsa-tag bsa-warning">{t('Stock bas')}</span></div>
      </div>
      <div className="bsa-panel">
        <div className="bsa-panel-head"><History size={15}/><strong>{t('Derniers mouvements')}</strong></div>
        <div className="bsa-row">
          <span className="bsa-row-icon"><ArrowUpRight size={15}/></span>
          <span><strong>{t('Sortie')}</strong><small>{t('Préparation d’un colis')}</small></span>
          <b>−4</b>
        </div>
        <div className="bsa-row">
          <span className="bsa-row-icon"><ArrowDownLeft size={15}/></span>
          <span><strong>{t('Entrée')}</strong><small>{t('Réception fournisseur')}</small></span>
          <b>+8</b>
        </div>
      </div>
    </div>
  </SceneExample>;
}

export async function BusinessMioScene() {
  const {t} = await getServerI18n();
  return <SceneExample variant="mio" title="Mio Business" icon={<AudioLines size={18}/>}>
    <p className="bsa-question">{t('Quels besoins de réapprovisionnement ?')}</p>
    <div className="bsa-panel bsa-mio-answer">
      <div className="bsa-panel-head"><Package size={15}/><strong>{t('Boîte kraft')}</strong><small>EMB-014</small></div>
      <div className="bsa-mio-result"><b>18</b><span>{t('unités à prévoir')}</span></div>
      <div className="bsa-mio-equation"><span>{t('24 au maximum')}</span><span>−</span><span>{t('6 en stock')}</span></div>
      <p className="bsa-mio-foot"><ShieldCheck size={14}/> {t('Mode conseil · Lecture seule')}</p>
    </div>
  </SceneExample>;
}

export async function BusinessContactsScene() {
  const {t} = await getServerI18n();
  return <SceneExample variant="contacts" title={t("Carnet de contacts")} icon={<ContactRound size={18}/>}>
    <div className="bsa-columns bsa-contact-grid">
      <div className="bsa-panel bsa-contact">
        <span className="bsa-contact-icon"><UserRound size={23}/></span>
        <div><span className="bsa-tag">{t('Client')}</span><strong>Studio Lune</strong><small>{t('Contact et notes de suivi')}</small></div>
      </div>
      <div className="bsa-panel bsa-contact">
        <span className="bsa-contact-icon"><Truck size={23}/></span>
        <div><span className="bsa-tag">{t('Fournisseur')}</span><strong>Maison Papier</strong><small>{t('Coordonnées et notes internes')}</small></div>
      </div>
    </div>
  </SceneExample>;
}

export async function BusinessTeamScene() {
  const {t} = await getServerI18n();
  return <SceneExample variant="team" title={t("Équipe et accès")} icon={<Users size={18}/>}>
    <div className="bsa-columns bsa-team-grid">
      <div className="bsa-panel">
        <div className="bsa-panel-head"><ShieldCheck size={15}/><strong>{t('Rôles')}</strong></div>
        <div className="bsa-row"><span className="bsa-avatar">CL</span><span><strong>Camille</strong><small>{t('Dirigeant')}</small></span></div>
        <div className="bsa-row"><span className="bsa-avatar">AM</span><span><strong>Alex</strong><small>{t('Responsable')}</small></span></div>
        <div className="bsa-row"><span className="bsa-avatar">SL</span><span><strong>Sacha</strong><small>{t('Commercial')}</small></span></div>
      </div>
      <div className="bsa-panel bsa-journal">
        <div className="bsa-panel-head"><History size={15}/><strong>{t('Journal d’activité')}</strong></div>
        <div className="bsa-entry"><small>{t('10 h 42 · Alex')}</small><strong>{t('Sortie de 4 unités')}</strong><small>{t('Boîte kraft')}</small></div>
        <div className="bsa-entry"><small>{t('09 h 15 · Sacha')}</small><strong>{t('Fiche client mise à jour')}</strong><small>Studio Lune</small></div>
      </div>
    </div>
  </SceneExample>;
}

export async function BusinessContinuityScene() {
  const {t} = await getServerI18n();
  return <SceneExample variant="continuity" title={t("Sauvegarde et transmission")} icon={<Building2 size={18}/>}>
    <div className="bsa-flow">
      <div className="bsa-panel"><span className="bsa-row-icon"><FileJson size={18}/></span><strong>{t('Fichier de reprise')}</strong><small>{t('Sauvegarde Tymio')}</small></div>
      <ArrowRight size={19}/>
      <div className="bsa-panel"><span className="bsa-row-icon"><Building2 size={18}/></span><strong>{t('Nouvel espace')}</strong><small>{t('Catalogue, stocks et contacts')}</small></div>
    </div>
    <div className="bsa-panel bsa-transfer">
      <span className="bsa-row-icon"><Users size={17}/></span>
      <div><strong>{t('Demande de transfert')}</strong><small>Camille → Alex</small></div>
      <span className="bsa-tag bsa-warning">{t('À accepter')}</span>
    </div>
  </SceneExample>;
}
