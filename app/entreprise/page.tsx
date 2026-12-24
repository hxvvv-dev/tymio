import {getServerI18n} from '@/lib/i18n-server';
import {OfferPresentation} from '@/components/offer-presentation';
import {BusinessFeatureArt} from '@/components/business-offer-art';
import {
  BusinessContactsScene, BusinessContinuityScene, BusinessMioScene, BusinessStockScene, BusinessTeamScene,
} from '@/components/business-offer-scenes';
import {businessOffer} from '@/lib/enterprise-pricing';
import {businessOfferName} from '@/lib/saas-plans';
import '../offer-glass.css';

export async function generateMetadata() {
  const {t} = await getServerI18n();
  return {
    title: t('Tymio Business · Votre activité, en équipe'),
    description: t('Suivez votre catalogue et vos stocks, gérez vos contacts et partagez votre espace selon les rôles de l’équipe.'),
    robots: {index: false, follow: false},
  };
}

type Props = {searchParams: Promise<{interval?: string | string[]}>};

export default async function Page({searchParams}: Props) {
  const {t} = await getServerI18n();
  const interval = (await searchParams).interval === 'year' ? 'year' : 'month';

  return <OfferPresentation
    variant="business"
    name={businessOfferName}
    route="/entreprise"
    interval={interval}
    title={[t('Gardez le cap'), t('sur votre activité.')]}
    intro={t("Suivez vos stocks, retrouvez les coordonnées de vos fournisseurs et choisissez les accès de chaque membre de l’équipe.", "Track stock, find supplier contact details and choose what each team member can access.")}
    status={t("Espace accessible en pilote")}
    benefitTitle={[t('Un seul espace.', 'One workspace.'), t('Toute votre équipe.', 'Your whole team.')]}
    benefitIntro={t("Quand un produit vient à manquer, votre équipe sait quoi commander et qui contacter.", "When stock runs low, your team knows what to order and who to contact.")}
    benefits={[
      {title: t('Repérez les stocks bas'), description: t('Les seuils de votre catalogue vous indiquent quelles références surveiller.'), art: <BusinessFeatureArt kind="stock"/>},
      {title: t('Retrouvez vos contacts'), description: t('Les fiches clients et fournisseurs réunissent coordonnées et notes de suivi.'), art: <BusinessFeatureArt kind="contacts"/>},
      {title: t('Répartissez les accès'), description: t('Chaque membre accède aux outils prévus pour son rôle dans l’équipe.'), art: <BusinessFeatureArt kind="team"/>},
    ]}
    story={{
      label: t('Dans l’espace Business'),
      title: t('Une journée à l’Atelier Horizon.'),
      intro: t('Suivez un atelier fictif qui prépare des colis, surveille ses stocks et organise le travail de son équipe.'),
      steps: [
        {
          id: 'catalogue-stocks',
          label: t('Catalogue et stocks'),
          title: t('Six boîtes en rayon. Est-ce assez ?'),
          description: t('L’atelier retrouve chaque produit par nom, référence ou catégorie. Les boîtes kraft passent sous le seuil de 12 unités et apparaissent dans les stocks à surveiller.'),
          details: [t('Fixez un seuil minimum et un maximum par référence.'), t('Enregistrez les entrées et sorties avec leur motif.')],
          art: <BusinessStockScene/>,
        },
        {
          id: 'mio-business',
          label: 'Mio Business',
          title: t('Combien faut-il prévoir ?'),
          description: t('Mio calcule le réapprovisionnement à partir du stock et des seuils saisis. Pour revenir au maximum de 24 boîtes, l’atelier peut en prévoir 18.'),
          details: [t('Posez la question par écrit ou dictez-la selon votre navigateur.'), t('Consultez la méthode de calcul et la fiche produit. Mio analyse en lecture seule.')],
          art: <BusinessMioScene/>,
        },
        {
          id: 'contacts-business',
          label: t('Clients et fournisseurs'),
          title: t('À qui écrire pour les boîtes ?'),
          description: t('Maison Papier est dans le carnet fournisseurs. L’équipe retrouve ses coordonnées et ses notes, tandis que le dossier Studio Lune reste dans le carnet clients.'),
          details: [t('Renseignez un e-mail, un téléphone, une adresse et des notes.'), t('Ajoutez ou archivez une fiche selon les droits de votre rôle.')],
          art: <BusinessContactsScene/>,
        },
        {
          id: 'equipe-historique',
          label: t('Équipe et historique'),
          title: t('Qui a sorti les quatre boîtes ?'),
          description: t('Alex a enregistré la sortie. Camille retrouve l’action, son auteur et sa date dans le journal de l’atelier.'),
          details: [t('La direction invite les membres et leur attribue un rôle.'), t('Les rôles Dirigeant et Responsable consultent le journal d’activité.')],
          art: <BusinessTeamScene/>,
        },
        {
          id: 'sauvegarde-transmission',
          label: t('Sauvegarde et transmission'),
          title: t('Gardez une copie. Passez le relais.'),
          description: t('La direction peut créer un nouvel espace à partir d’une sauvegarde Tymio, avec le catalogue, les quantités et les contacts de l’atelier.'),
          details: [t('Conservez les historiques accessibles dans un export JSON séparé.'), t('La transmission de la direction prend effet à l’acceptation du membre désigné.')],
          art: <BusinessContinuityScene/>,
        },
      ],
    }}
    pricing={{
      monthlyCents: businessOffer.monthlyCents,
      annualCents: businessOffer.annualCents,
      tax: businessOffer.taxLabel,
      unit: t('Par espace Business.'),
      features: businessOffer.features,
      note: t('Accès réservé aux comptes du pilote Business. La souscription en ligne est en préparation.','Access is limited to Business pilot accounts. Online subscriptions are coming soon.'),
      action: {href: '/business', label: t('Accès au pilote Business','Business pilot access')},
    }}
    questions={[
      {question: t('Le tarif dépend-il du nombre de collaborateurs ?'), answer: t('Le tarif affiché s’applique à l’espace Business. Les fonctionnalités sont accessibles selon le rôle de chaque membre.')},
      {question: t('Que peut faire Mio Business ?'), answer: t('Il repère les stocks bas, calcule un besoin de réapprovisionnement à partir de vos seuils et retrouve les contacts accessibles à votre rôle. Votre équipe valide elle-même les mouvements de stock.')},
      {question: t('Que contient une sauvegarde de reprise ?'), answer: t('Elle permet de recréer le catalogue, les quantités en stock et les contacts dans une entreprise distincte. La direction invite les membres dans ce nouvel espace. Le journal et les anciens mouvements sont disponibles dans l’export JSON séparé selon vos droits.')},
      {question: t('Que puis-je utiliser pendant le pilote ?'), answer: t('Les comptes autorisés au pilote Business peuvent utiliser les outils selon leur rôle. Avec Tymio Gratuit ou Pro, vous pouvez consulter l’aperçu.','Business pilot accounts can use the tools allowed by their role. Tymio Free and Pro include a preview.')},
    ]}
    other={{href: `/pro?interval=${interval}`, label: t('Découvrir Tymio Pro')}}
  />;
}
