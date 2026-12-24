'use client';

import {useState} from 'react';
import Link from 'next/link';
import {ArrowLeft,ArrowRight,LockKeyhole,Package,Users,Truck} from 'lucide-react';
import {ThemeToggle} from './appearance';
import {DayHorizon} from './day-horizon';
import {useI18n} from './language-provider';
import {businessOffer} from '@/lib/enterprise-pricing';
import {formatOfferPrice} from '@/lib/saas-plans';
import '@/app/business/business-upgrade.css';

// Static examples only. This preview never reads company records.
export function BusinessUpgrade(){
 const {t,intlLocale}=useI18n();
 const [view,setView]=useState(0);
 const examples=[
  {name:t('Stocks','Stock'),icon:Package,tip:t('Il reste 3 lampes Aube. Prévoyez un réassort.','Only 3 Aube lamps left. Time to restock.'),
   rows:[[t('Lampe Aube','Aube lamp'),'L01','3'],[t('Suspension Halo','Halo pendant'),'L02','18'],[t('Applique Brume','Brume wall light'),'L03','11']]},
  {name:t('Clients','Customers'),icon:Users,tip:t('Retrouvez les coordonnées de vos clients en demandant à Mio.','Ask Mio to find customer contact details.'),
   rows:[['Studio Rivage',t('Client','Customer'),'Lyon'],['Maison Sola',t('Client','Customer'),'Paris']]},
  {name:t('Fournisseurs','Suppliers'),icon:Truck,tip:t('Demandez à Mio les coordonnées de Verre & Co.','Ask Mio for the contact details of Verre & Co.'),
   rows:[['Verre & Co',t('Fournisseur','Supplier'),'Annecy']]}
 ];
 const example=examples[view];
 return <div className="biz-app biz-preview">
  <header>
   <Link href="/?page=calendar" prefetch={false}><ArrowLeft size={17}/>{t('Retour au calendrier','Back to calendar')}</Link>
   <ThemeToggle/>
  </header>
  <main>
   <section>
    <div className="bp-label"><LockKeyhole size={15}/>{t('Accès réservé','Restricted access')}</div>
    <h1>{t('Passez à','Upgrade to')} <span>Tymio Business</span></h1>
    <p>{t('Suivez vos stocks, retrouvez vos contacts et travaillez en équipe dans un espace dédié.','Track inventory, find contacts and work with your team in one workspace.')}</p>
    <div className="bp-price"><strong>{formatOfferPrice(businessOffer.monthlyCents,intlLocale)}</strong> {t('HT par mois et par espace','per month per workspace, excl. tax')}</div>
    <a className="biz-btn is-primary" href="/entreprise#tarif">{t('Voir l’offre Business','View Business plan')}<ArrowRight size={17}/></a>
    <a className="bp-tour" href="/entreprise#parcours">{t('Voir la démo','Watch the demo')}</a>
   </section>
   <section className="bp-demo" aria-label={t('Aperçu avec des données fictives','Preview with sample data')}>
    <div className="day-feature">
     <DayHorizon/>
     <div><small>{t('Exemple','Example')}</small><h2>Atelier Lumen</h2></div>
    </div>
    <div className="bp-tools" role="group" aria-label={t('Explorer les outils','Explore tools')}>
     {examples.map(({icon:Icon,name},i)=><button type="button" key={name} aria-pressed={i===view} onClick={()=>setView(i)}><Icon size={16}/>{name}</button>)}
    </div>
    <div aria-live="polite" aria-atomic="true">
     <ul key={view}>
      {example.rows.map(([name,detail,value])=><li key={name}>
       <div><strong>{name}</strong><small>{detail}</small></div>
       {view===0&&<span className="bp-bar"><i style={{width:Number(value)/30*100+'%'}}/></span>}
       <strong>{value} {view===0?t('en stock','in stock'):null}</strong>
      </li>)}
     </ul>
     <div className="bp-mio"><img src="/tymio-logo.png" width="38" height="46" alt=""/><div><strong>Mio Business</strong><p>{example.tip}</p></div></div>
    </div>
   </section>
  </main>
 </div>;
}
