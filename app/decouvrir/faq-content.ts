import {createTranslator, type Locale} from '@/lib/i18n';
import {businessOffer} from '@/lib/enterprise-pricing';
import {formatOfferPrice, saasPlans} from '@/lib/saas-plans';

const pro = saasPlans.pro;

export function getDiscoverFaq(locale: Locale) {
  const t = createTranslator(locale);
  return [
    {
      id: 'faq-agenda',
      title: t('Agenda et partage'),
      items: [
        {
          question: t('Que puis-je faire gratuitement ?'),
          answer: t('Créez vos calendriers personnels ou professionnels, planifiez vos rendez-vous et suivez vos tâches. Vous pouvez aussi partager un calendrier et garder des notes privées saisies à la main. La formule gratuite est sans limite de durée et sans carte bancaire.'),
        },
        {
          question: t('Qui peut modifier un agenda partagé ?'),
          answer: t('Invitez vos proches ou vos collègues à consulter un calendrier commun, par exemple celui de la famille. Dans le pilote, le propriétaire gère les rendez-vous et les personnes invitées les consultent. Chacun garde aussi son espace personnel.'),
        },
        {
          question: t('Tymio fonctionne-t-il sur mobile ?'),
          answer: t('Oui, ouvrez Tymio dans votre navigateur sur iPhone ou Android. Sur les appareils compatibles, ajoutez-le à l’écran d’accueil pour retrouver votre agenda en un geste. Pour dicter une demande à Mio, votre navigateur doit prendre en charge la dictée et avoir accès au micro.'),
        },
      ],
    },
    {
      id: 'faq-mio-documents',
      title: t('Mio et documents'),
      items: [
        {
          question: t('Comment créer un rendez-vous avec Mio ?'),
          answer: t('Avec Pro, écrivez ou dictez par exemple « Ajoute un déjeuner vendredi à 12h ». Mio prépare une proposition que vous pouvez ajuster avant de la confirmer. Dans le pilote, la conversation IA avancée est en cours d’activation.'),
        },
        {
          question: t('Comment retrouver mes documents ?'),
          answer: t('Avec Pro, importez un e-mail au format .eml, jusqu’à 8 Mo par fichier. Pour retrouver une facture, cherchez par expéditeur ou filtrez par catégorie. Ouvrez sa fiche pour consulter le message et ses pièces jointes disponibles.'),
        },
      ],
    },
    {
      id: 'faq-offres',
      title: t('Offres et accès'),
      items: [
        {
          question: t('Que comprend Tymio Pro ?'),
          answer: locale === 'en'
            ? `Pro includes everything in Free, plus Mio, your AI voice assistant, and tools to sort and select documents. It costs ${formatOfferPrice(pro.monthlyCents, locale)} per month or ${formatOfferPrice(pro.annualCents, locale)} per year per account, including VAT. New subscriptions are not open yet.`
            : `Vous gardez les fonctions gratuites. Avec Pro, vous pouvez aussi dicter un rendez-vous à Mio et retrouver les pièces jointes de vos e-mails importés. Le tarif par compte est de ${formatOfferPrice(pro.monthlyCents, locale)} TTC par mois ou ${formatOfferPrice(pro.annualCents, locale)} TTC par an. Les nouvelles souscriptions sont en préparation.`,
          link: {href: '/pro', label: t('Découvrir Tymio Pro')},
        },
        {
          question: t('Que comprend Tymio Business ?'),
          answer: locale === 'en'
            ? `Track stock, customers and suppliers in a shared workspace with role-based access. Each workspace costs ${formatOfferPrice(businessOffer.monthlyCents, locale)} per month or ${formatOfferPrice(businessOffer.annualCents, locale)} per year, excluding VAT. Business is available in the pilot. Subscriptions are not open yet.`
            : `Votre équipe suit les stocks et consulte les fiches des clients et fournisseurs. Vous choisissez les accès de chacun selon son rôle. Le tarif par espace est de ${formatOfferPrice(businessOffer.monthlyCents, locale)} ${businessOffer.taxLabel} par mois ou ${formatOfferPrice(businessOffer.annualCents, locale)} ${businessOffer.taxLabel} par an. Business est accessible en pilote et la souscription est en préparation.`,
          link: {href: '/entreprise', label: t('Découvrir Tymio Business')},
        },
      ],
    },
  ];
}
