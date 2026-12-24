import {MoreArrow} from '@/components/ui-transitions';
import {Bike, PackageOpen} from 'lucide-react';
import {OfferLandscape} from '@/components/offer-landscape';
import {getServerI18n} from '@/lib/i18n-server';
import {businessOfferName, saasPlans} from '@/lib/saas-plans';
import './offer-previews.css';

export async function OfferPreviews({interval}: {interval: 'month' | 'year'}) {
  const {t} = await getServerI18n();
  const stories = [
    {
      id: 'pro',
      name: saasPlans.pro.name,
      href: '/pro',
      Icon: Bike,
      audience: t('Assistant vocal et documents', 'Voice assistant and documents'),
      question: t('« On se fait un tour à vélo ? »', '“Fancy a bike ride on Thursday?”'),
      story: t(
        'Vous demandez à Mio de trouver 45 minutes jeudi. Il vous propose 18 h, vous confirmez. Et quand le loueur vous demande la réservation, vous retrouvez le PDF dans vos e-mails importés.',
        'You ask Mio to find 45 minutes on Thursday. Mio suggests 6 pm and you confirm the ride. At the bike shop, pull up your rental confirmation from the emails you’ve imported.'
      ),
      link: t('Découvrir Tymio Pro', 'Explore Tymio Pro'),
    },
    {
      id: 'business',
      name: businessOfferName,
      href: '/entreprise',
      Icon: PackageOpen,
      audience: t('Pour les entreprises', 'For businesses'),
      question: t('« Il reste assez de boîtes ? »', '“Do we have enough boxes left?”'),
      story: t(
        'Il reste 6 boîtes à l’atelier. Mio Business suggère d’en commander 18 pour revenir au stock prévu de 24. Votre collègue a accès au carnet de fournisseurs et peut passer commande sans attendre votre retour.',
        'Just 6 boxes left in the workshop. Mio Business suggests ordering 18 to bring stock back up to 24. Your colleague has access to the supplier directory and can place the order without waiting for you to get back.'
      ),
      link: t('Découvrir Tymio Business', 'Explore Tymio Business'),
    },
  ];

  return (
    <section className="mk-section plan-stories" id="formules" aria-label={t('Tymio Pro et Tymio Business', 'Tymio Pro and Tymio Business')}>
      {stories.map(({id, name, href, Icon, audience, question, story, link}) => (
        <article className="plan-story" key={id} id={id} aria-labelledby={id + '-title'} data-reveal>
          <div className="plan-art" data-drift>
            <OfferLandscape business={id === 'business'}/>
            <h2 id={id + '-title'}>{name}</h2>
          </div>
          <div className="plan-copy">
            <p className="plan-audience"><Icon size={19} aria-hidden/>{audience}</p>
            <h3>{question}</h3>
            <p>{story}</p>
            <a href={href + '?interval=' + interval}>{link} <MoreArrow/></a>
          </div>
        </article>
      ))}
    </section>
  );
}
