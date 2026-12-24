import {getServerI18n} from '@/lib/i18n-server';
import {OfferPresentation} from '@/components/offer-presentation';
import {ProFeatureArt} from '@/components/pro-offer-art';
import {ProConfirmScene, ProSelectScene, ProSortScene, ProVoiceScene, proVoiceExample} from '@/components/pro-offer-scenes';
import {billingPolicy, proFeatures, saasPlans} from '@/lib/saas-plans';
import '../offer-glass.css';

export async function generateMetadata() {
  const {t} = await getServerI18n();
  return {
    title: t('Tymio Pro · Mio vocal et vos documents'),
    description: t('Avec Tymio Pro, dictez un rendez-vous à Mio, vérifiez sa proposition et retrouvez les pièces jointes de vos e-mails importés.'),
    robots: {index: false, follow: false},
  };
}

type Props = {searchParams: Promise<{interval?: string | string[]}>};

export default async function Page({searchParams}: Props) {
  const {t, locale} = await getServerI18n();
  const interval = (await searchParams).interval === 'year' ? 'year' : 'month';
  const plan = saasPlans.pro;

  return <OfferPresentation
    variant="pro"
    name={plan.name}
    route="/pro"
    interval={interval}
    title={[t('Votre journée,'), t('à portée de voix.')]}
    intro={t("Dictez vos rendez-vous à Mio. Vérifiez chaque proposition et retrouvez les pièces jointes de vos e-mails importés.", "Dictate appointments to Mio. Review each suggestion and find attachments from your imported emails.")}
    status={t("Tous les outils de Tymio Gratuit inclus", "All Tymio Free tools included")}
    benefitTitle={[t('Parlez à Mio.', 'Talk to Mio.'), t('Retrouvez vos documents.', 'Find your documents.')]}
    benefitIntro={t("Un créneau à trouver ou une facture à récupérer ? Voici comment faire les deux dans Tymio.", "Need a free time slot or a copy of an invoice? Here’s how to find both in Tymio.")}
    benefits={[
      {title: t('Dictez à Mio'), description: t('Préparez un rendez-vous, demandez votre programme ou cherchez un créneau en parlant.'), art: <ProFeatureArt kind="voice"/>},
      {title: t('Triez vos documents'), description: t('Parcourez vos e-mails importés par catégorie, par date, par montant ou par organisme.'), art: <ProFeatureArt kind="sort"/>},
      {title: t('Sélectionnez le bon document'), description: t('Ouvrez sa fiche pour relire le message importé et télécharger les pièces jointes disponibles.'), art: <ProFeatureArt kind="select"/>},
    ]}
    story={{
      label: t('Pro en pratique'),
      title: t('Du rendez-vous à la facture.', 'From scheduling to invoices.'),
      intro: t('Deux situations du quotidien pour découvrir la dictée avec Mio et la recherche dans vos e-mails importés.'),
      steps: [
        {
          id: 'dicter',
          label: t('Mio vocal'),
          title: t('Dites-le pendant que vous y pensez.'),
          description: locale === 'en'
            ? `“${t(proVoiceExample)}” Open Mio, allow microphone access and dictate your request.`
            : `« ${proVoiceExample} » Ouvrez Mio, autorisez le micro et dictez votre demande.`,
          details: [t('Pour ajouter un rendez-vous, précisez son titre, le jour et l’heure.'), t('Vous pouvez aussi demander « Mon programme demain » ou « Trouve un créneau de 30 minutes ».')],
          art: <ProVoiceScene/>,
        },
        {
          id: 'verifier',
          label: t('Proposition'),
          title: t('Relisez, ajustez, puis validez.'),
          description: t('Mio prépare la sortie vélo pour jeudi à 18 h. Vérifiez la date et l’heure avant d’appliquer la proposition.'),
          details: [t('Un détail a changé ? Ouvrez « Modifier la proposition » pour ajuster le brouillon.'), t('« Appliquer la proposition » enregistre le rendez-vous dans votre calendrier.')],
          art: <ProConfirmScene/>,
        },
        {
          id: 'trier',
          label: t('Tri des documents'),
          title: t('Retrouvez la facture parmi vos imports.'),
          description: t('Importez l’e-mail de votre fournisseur au format .eml. Pour retrouver la facture, cherchez « électricité » ou triez les documents par catégorie.'),
          details: [t('La recherche tient compte de l’objet, de l’expéditeur et du texte disponible.'), t('Vérifiez le classement proposé et ajustez la catégorie depuis la fiche si besoin.')],
          art: <ProSortScene/>,
        },
        {
          id: 'consulter',
          label: t('Sélection d’un document'),
          title: t('Ouvrez la fiche qui vous intéresse.'),
          description: t('Sélectionnez la facture d’électricité pour relire le message et télécharger le PDF importé.'),
          details: [t('La fiche rassemble l’expéditeur, le texte du message et ses pièces jointes disponibles.'), t('Si une échéance apparaît, vérifiez-la dans le message d’origine.')],
          art: <ProSelectScene/>,
        },
      ],
    }}
    pricing={{
      monthlyCents: plan.monthlyCents,
      annualCents: plan.annualCents,
      tax: 'TTC',
      unit: t('Par compte.'),
      features: proFeatures,
      note: locale === 'en'
        ? `${billingPolicy.trialDays}-day trial for an eligible first subscription. A payment card is required. Check availability on your Subscription page.`
        : `${billingPolicy.trialDays} jours d’essai pour un premier abonnement éligible, avec carte bancaire. La disponibilité est indiquée dans votre espace Abonnement.`,
      action: {href: `/abonnement?plan=pro&interval=${interval}`, label: t('Voir mon abonnement')},
    }}
    questions={[
      {question: t('Que faire si mon microphone ne fonctionne pas ?'), answer: t('La dictée dépend du navigateur et de l’autorisation du micro. Vous pouvez écrire à Mio si le micro est refusé ou si votre navigateur ne propose pas la dictée. Les commandes simples fonctionnent pendant que la conversation IA avancée est en cours d’activation.')},
      {question: t('Que puis-je demander à Mio ?'), answer: t('Mio peut préparer un rendez-vous ou une tâche, consulter votre programme ou chercher un créneau. Pour déplacer un événement, donnez son titre exact et le nouvel horaire. Pour modifier un événement récurrent, ouvrez sa fiche.')},
      {question: t('Quand le rendez-vous est-il enregistré ?'), answer: t('Mio prépare d’abord un brouillon. Vous pouvez le relire, le modifier ou l’annuler. Le rendez-vous est enregistré quand vous appliquez la proposition ou que vous enregistrez sa fiche après modification.')},
      {question: t('Comment importer un e-mail dans Documents ?'), answer: t('Enregistrez le message au format .eml, puis sélectionnez « Importer un e-mail » dans Documents. Chaque fichier peut faire jusqu’à 8 Mo. Les connexions directes à Gmail et Outlook dépendent de leur activation dans le pilote.')},
      {question: t('Que contient la fiche d’un document ?'), answer: t('Vous y retrouvez l’expéditeur, la catégorie, le texte du message quand il est lisible et les pièces jointes importées que vous pouvez télécharger. Si une date ou un montant est repéré, comparez-le au message d’origine.')},
    ]}
    other={{href: `/entreprise?interval=${interval}`, label: t('Découvrir Tymio Business')}}
  />;
}
