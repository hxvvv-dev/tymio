# Tymio — Direction artistique et storyboard de l’accueil

Proposition du 14 octobre 2026 pour `/decouvrir`. Ce document traduit le brief en contenu et en règles de mise en scène. Les valeurs de mouvement ci-dessous sont des cibles de conception à ajuster après contrôle du rendu, pas un compte rendu de tests déjà réalisés.

## 1. Produit, cible et promesse

**Ce que présente la page :** un calendrier numérique qui réunit rendez-vous, tâches et calendriers de groupe, avec Mio comme point d’entrée vocal ou écrit.

**Cible proposée :** les personnes qui organisent à la fois leur travail, leurs projets et la vie familiale. Cette cible est déduite des fonctions présentes ; elle reste une proposition marketing, sans étude utilisateur à ce stade.

**Bénéfice concret :** retrouver son planning, ses priorités et les moments partagés dans le même espace.

**Différence à montrer :** la continuité entre une demande à Mio, un rendez-vous visible dans le calendrier et les autres vues du quotidien. Présenter ce parcours sans affirmer que Tymio est objectivement « meilleur » ou « plus rapide » que des alternatives non comparées.

### État du produit constaté dans le code

| Sujet | Constat | Conséquence pour l’accueil |
|---|---|---|
| Calendrier et tâches | Composants réels `CalendarView`, `ItemList` et `MioHero` déjà utilisés dans l’aperçu marketing. Plusieurs vues, catégories et validation d’une tâche sont démontrables localement. | Montrer ces composants avec des données d’exemple, sans inventer une autre interface. |
| Groupes | L’aperçu possède le calendrier Famille, deux membres d’exemple et un rôle de responsable. | Montrer le planning partagé et distinguer les données de démonstration des données personnelles. |
| Mio | Le contenu public indique des commandes simples dans le pilote et une IA avancée en cours d’activation. Le bouton Mio de l’aperçu informe, sans utiliser le microphone. | Ne pas simuler une conversation IA réellement exécutée. Une demande illustrée doit être identifiée comme exemple. |
| Documents et messageries | L’espace est présent dans le discours produit ; Gmail et Outlook sont indiqués en cours d’activation. | Les présenter comme fonction en préparation, dans les détails, pas comme bénéfice principal immédiatement disponible. |
| Abonnement | `lib/saas-plans.ts` expose Premium à 8,99 €/mois ou 89,99 €/an. Pro est masqué. | Une seule offre visible, alimentée par la configuration, sans dupliquer des prix en dur dans de nouveaux composants. |
| Essai | La politique prévoit 7 jours, carte requise, sans offre gratuite permanente. | Ne jamais proposer « Commencer gratuitement » sans contexte. Afficher la durée et la suite payante. |
| Ouverture | L’accueil et la carte d’offre indiquent un pilote privé, des souscriptions non ouvertes et des comptes en préparation. L’écran de compte possède un état de préparation selon la configuration serveur. | Garder cette disponibilité explicite. Un lien vers le compte n’équivaut pas à l’ouverture publique des inscriptions ou du paiement. |
| Appareils | L’application est utilisable dans le navigateur et installable sur les appareils compatibles. | Ne pas promettre des applications natives publiées dans les stores. |

Ces constats proviennent de `app/decouvrir/page.tsx`, `components/marketing-product-preview.tsx`, `components/account-access.tsx`, `components/marketing-demo.tsx` et `lib/saas-plans.ts`. Ils ne valent pas vérification de la disponibilité des services externes en production.

## 2. Références et concept créatif

Les quatre liens transmis ensuite ont été consultés dans Chrome le 14 octobre 2026, avec plusieurs positions de lecture. Les observations ci-dessous portent sur les compositions et séquences visibles, sans déduire des durées de transition ou des techniques de développement non vérifiées.

| Référence consultée | Observations | Adaptation à Tymio |
|---|---|---|
| [Alchemy Markets — Crypto Platform](https://fr.pinterest.com/pin/697565429818952202/) — [lien fourni](https://pin.it/6ENHIxEC1), 36 s | Hero blanc, typographie qui s’assemble, petits objets dorés/violets ; passage à une section bleu nuit avec grand « Invest » et cartes ; section claire en trois étapes ; profondeur des interfaces sur fond sombre. | Contraste entre accueil bleu clair et scène du film bleu profond ; volume discret autour du calendrier ; progression en trois vues. |
| [Top 12 Web Design Trends 2020](https://fr.pinterest.com/pin/697565429812745088/) — [lien fourni](https://pin.it/XvnKrOVrZ), 23 s | Démonstration Assembly Payments : titre gras à gauche, visuels à droite, fond blanc/lavande, carte de transaction superposée à une photo ; sections Marketplace Payments et Digital Wallets ; blocs colorés en conclusion. | Hiérarchie bénéfice/produit, éléments superposés mais ordonnés, couleurs de catégories et petites preuves visuelles. |
| [Publication de Can Uzun](https://fr.pinterest.com/pin/935482153865056813/) — [lien fourni](https://pin.it/6lfHTnYck), 1 min 39 s | Présentation de trading noire et verte : statistiques alignées, halo vertical, smartphone dans une bannière, parcours en trois étapes, grille de quatre cartes, titre « All in one place » éclairé. | Interface stable au centre du récit ; lumière cyan mesurée ; les explications et les écrans changent ensemble au scroll. Aucun chiffre commercial emprunté. |
| [Perfect Scroll Animation Lighting Effect](https://fr.pinterest.com/pin/926052742129752155/) — [lien fourni](https://pin.it/6AvEXhIaU), 22 s | RedSun : fond noir, accent orange, titre centré, dashboard révélé au défilement, arcs lumineux autour d’une fonctionnalité, cartes de prix. | Halo bleu lié à la souris autour du produit ; film en perspective limitée ; lumière décorative sans masquer les contrôles. |

La composition, les textes et les ressources de Tymio restent originaux. Aucun logo, écran, témoignage ou élément financier de ces références n’est réutilisé.

**Concept : « Votre quotidien prend place. »**

Le mouvement traduit une organisation : quelques éléments arrivent, s’alignent, puis laissent une interface stable et exploitable. La profondeur sert à rapprocher le produit ; elle ne transforme pas les textes en objets difficiles à lire. Mio accompagne le calendrier sans détourner l’attention des fonctions.

Principes retenus :

- Un seul point d’attention animé par section : produit au premier écran, aperçu dans la démonstration, flèche au niveau du film.
- Une hiérarchie lisible immédiatement : produit, bénéfice, action. Aucun texte principal ni bouton n’attend une animation pour apparaître.
- Des mises en place courtes, suivies de repos. Pas de rotation permanente des interfaces.
- Un scroll naturel : aucune capture de la molette, aucun écran bloqué, aucune obligation de regarder le film.
- Des contrôles réels et une alternative statique équivalente.

## 3. Direction artistique

### Palette

| Rôle | Intention | Valeur de référence |
|---|---|---|
| Fond clair | Bleu très pâle, respiration entre les scènes | `#F0F7FF` |
| Encre principale | Bleu nuit, titres et texte de lecture | `#102F56` |
| Action principale | Bleu franc, boutons et sélection | `#1464E8` |
| Accent Mio | Cyan, détail de lumière et signal vocal | `#72DFF7` |
| Surface | Blanc, aperçu du produit | `#FFFFFF` |
| Scène sombre | Bleu profond du film | `#0D2D55` |

Réutiliser en priorité les variables de thème existantes. Les valeurs ci-dessus précisent l’intention visuelle ; elles ne remplacent pas automatiquement les couleurs des composants partagés. Le cyan sert d’accent sur bleu sombre, pas de petit texte sur blanc. Vérifier les contrastes sur les deux thèmes et avec la transparence réelle des surfaces.

### Typographie et composition

- Conserver la police sans empattement déjà utilisée par Tymio ; éviter un chargement de police externe supplémentaire.
- Un titre de premier écran sur deux ou trois lignes, expressif mais concret. Taille fluide selon la largeur ; ne pas imposer les retours de ligne desktop sur mobile.
- Texte explicatif court, largeur de lecture d’environ 45 à 60 caractères. Les petites mentions de disponibilité doivent rester lisibles, avec un contraste suffisant.
- Trois bénéfices alignés, même structure et longueur comparable.
- Démonstration : explication courte à gauche, vrai produit à droite ou en dessous selon la place. Conserver une largeur suffisante pour lire le calendrier.
- Film : une composition simple à deux zones, une seule flèche qui indique réellement le lecteur.
- Limiter les cadres inclinés : une interface interactive doit retrouver une pose stable dès qu’on l’utilise.

### Visuels et profondeur

Utiliser le logo Mio existant, le film local et les composants réels. Le relief repose sur des transformations CSS légères, sans modèle 3D externe ni WebGL nécessaire. Si la perspective ne s’affiche pas, la surface reste un visuel 2D complet. Les catégories, intitulés de navigation et styles d’événements restent ceux de l’application.

## 4. Déroulé éditorial proposé

### Navigation

Liens : **Pourquoi Tymio · La démo · L’offre**.

Actions : **Se connecter** et **Découvrir l’offre**. La création de compte reste accessible dans le pied de page. Conserver une mention de l’état privé près du premier appel à l’action. L’action commerciale active doit correspondre à l’état du service : ne pas afficher « Acheter maintenant » pendant la préparation des souscriptions.

### Premier écran — comprendre Tymio

Sur-titre : **LE CALENDRIER AVEC UN ASSISTANT VOCAL.**

Titre : **Vos journées, enfin organisées.**

Texte : **Rendez-vous, tâches et calendriers partagés : retrouvez votre quotidien dans Tymio. Avec Mio, formulez une demande à la voix, vérifiez la proposition et gardez la main.**

Action principale : **Explorer la démo** → démonstration.

Action secondaire : **Découvrir l’offre** → tarifs et règles de l’essai.

Mention : **Pilote privé · Comptes en préparation. 7 jours d’essai à l’ouverture, puis abonnement.**

Mise en scène : illustration de calendrier au centre, une demande d’exemple et Mio autour. La vraie interface est présentée dans la démonstration. Pas d’accumulation de messages. La pose d’arrivée se stabilise rapidement, puis un déplacement très léger suit la souris sur ordinateur.

### Trois bénéfices — trois changements visibles

1. **Voyez votre journée en un regard.**
   Rendez-vous, catégories et plusieurs vues pour retrouver ce qui vient ensuite.
   Visuel : les événements se placent dans une grille réelle, puis restent stables.

2. **Retrouvez la prochaine chose à faire.**
   Une idée devient une tâche, avec une priorité et une durée.
   Visuel : une tâche cochée ; un état terminé compréhensible sans mouvement.

3. **Gardez le même planning à plusieurs.**
   Un calendrier partagé pour la famille, une équipe ou un projet.
   Visuel : un événement du calendrier Famille, avec des membres d’exemple clairement identifiés.

### Démonstration — trois étapes maximum

Titre : **Trois vues. Un quotidien plus clair.**

Introduction : **Faites défiler ou choisissez une étape. Explorez les mêmes vues que dans Tymio, avec des données d’exemple.**

| Étape | Texte | Écran réel montré | Interaction proposée |
|---|---|---|---|
| 01 · Calendrier | **Une place pour chaque moment.** Vos rendez-vous restent visibles par catégorie et par période. | `CalendarView` avec le bandeau `MioHero`. | Choisir Jour, 3 jours, Semaine ou Mois ; parcourir les dates. |
| 02 · Tâches | **Une chose après l’autre.** Consultez vos priorités et marquez une tâche terminée. | `ItemList` et les compteurs existants. | Cocher une tâche d’exemple ; mettre à jour les compteurs localement. |
| 03 · Groupes | **Le même planning, ensemble.** Retrouvez les événements d’un calendrier partagé. | Calendrier filtré sur le groupe Famille, identité et rôle du groupe. | Explorer le planning du groupe ; conserver ses propres données hors de cet aperçu. |

Le scroll peut sélectionner l’étape la plus visible. Un clic ou le clavier garde la priorité : ne pas remplacer une vue pendant que la personne utilise ses contrôles. Après une sélection manuelle, la vue reste choisie jusqu’au franchissement d’une autre étape du récit. Les trois boutons permettent toujours de revoir une étape.

Mention : **Données d’exemple. Rien n’est enregistré dans votre espace.**

### Film — découvrir Mio

Titre : **Un peu moins à penser. Beaucoup plus à vivre.**

Texte : **Rencontrez Tymio et Mio en 42 secondes.**

Action : **Lire le film** ; lien secondaire **Essayer la démonstration**.

Le film existant reste à lecture volontaire. La flèche mène vers le lecteur, se dessine une seule fois avec le scroll, puis reste pleinement visible. Pendant la lecture, arrêter les effets décoratifs proches. Garder les sous-titres, la transcription et les commandes du lecteur accessibles.

### Détails — ce qui relie les usages

Titre : **Parlez de votre journée. Vérifiez. Confirmez.**

Texte : **Décrivez un rendez-vous à la voix ou à l’écrit. Vérifiez le titre, l’horaire et la catégorie, puis confirmez les changements.**

Mention de disponibilité : **Commandes simples disponibles dans le pilote. Conversation IA avancée en cours d’activation.**

Autres détails : catégories, choix de vues, historique, rôles des groupes et accès depuis un navigateur. Documents et connexions Gmail/Outlook peuvent figurer dans un bloc secondaire étiqueté **En préparation**. Ne pas les mêler à des fonctions déjà démontrées.

### Réassurance et offre

Titre : **7 jours pour essayer. Puis votre abonnement.**

Texte : **Tymio Premium prévoit 7 jours d’essai gratuit, puis un abonnement mensuel ou annuel. Il n’y a pas d’offre gratuite permanente.**

Prix et règles issus de `saasPlans` et `billingPolicy`. Mentionner la carte requise et la possibilité d’annuler avant la fin de l’essai pour éviter le premier paiement, conformément au contenu existant. Afficher **Souscriptions pas encore ouvertes dans le pilote** tant que cet état reste celui du produit.

Réassurance factuelle : calendrier personnel distinct des groupes ; modifications visibles dans l’historique ; usage sur navigateur, avec installation sur les appareils compatibles. Ne pas ajouter de garantie absolue de sécurité, de remboursement ou de résultat.

Réserver dans la maquette éditoriale un futur emplacement pour des retours utilisateurs authentiques. Ne rien publier à cet endroit avant d’avoir une citation validée, son attribution et l’autorisation d’usage. Aucun compteur de clients ni note agrégée inventés.

### FAQ courte

- **Mio fonctionne-t-il à la voix ?** La dictée dépend du navigateur. Les commandes simples sont présentes dans le pilote ; l’IA avancée est en cours d’activation.
- **Puis-je essayer sans abonnement permanent ?** L’offre prévoit 7 jours d’essai au premier abonnement, puis le tarif choisi. Les souscriptions sont encore en préparation.
- **Mon calendrier personnel est-il partagé avec mon groupe ?** Les calendriers personnels et partagés sont séparés ; les rôles du groupe encadrent ses accès.
- **Puis-je utiliser Tymio sur téléphone ?** Oui, depuis un navigateur compatible. L’ajout à l’écran d’accueil dépend de l’appareil ; ne pas annoncer de publication dans les stores.

### Conclusion commerciale

Titre : **Votre prochaine journée commence ici.**

Texte : **Retrouvez votre planning, vos priorités et les moments partagés. Mio vous aide à faire le premier pas.**

Actions : **Découvrir l’offre** et **Se connecter**. Reprendre l’état privé et la règle **7 jours d’essai à l’ouverture, puis abonnement**. Lorsque l’ouverture sera réellement validée, le CTA pourra devenir **Essayer Tymio pendant 7 jours**, relié au parcours d’abonnement actif.

## 5. Storyboard des animations

Les amplitudes ci-dessous sont des plafonds ; réduire encore si la lecture ou l’utilisation devient moins nette. Privilégier `transform` et `opacity`. Ne pas ajouter une boucle JavaScript permanente pour un élément immobile.

| Élément | Objectif | Déclencheur | Mouvement, durée ou plage | Rythme | Mobile | Réduction des mouvements / pause |
|---|---|---|---|---|---|---|
| Produit au premier écran | Identifier le calendrier et Mio | Première visibilité | Élévation de 14 px et échelle 0,98 → 1, en 450–600 ms ; textes et CTA déjà lisibles | Décélération, une entrée | 8 px, sans rotation | Pose finale immédiate |
| Relief Mio / calendrier | Donner du volume sans distraire | Souris sur la scène, pointeur fin | Rotation plafonnée à ±3° ; plans déplacés de 3–8 px ; retour en 220 ms à la sortie | Réponse douce, pas d’oscillation permanente | Aucun suivi du doigt, afin de garder le scroll natif | Transformations neutres |
| Grand titre | Accompagner l’arrivée dans une section | Entrée entre 85 % et 45 % de la hauteur de fenêtre | Échelle 0,99 → 1 ; déplacement maximal 10 px ; texte toujours visible | Progression liée au scroll, arrêt à la position finale | Échelle désactivée, léger déplacement facultatif | Texte fixe et totalement visible |
| Trois bénéfices | Faire lire dans l’ordre | Première entrée de la rangée | Cartes en place par pas de 70 ms, 320–420 ms chacune ; aucune sortie répétée | Court décalage, puis repos | Révélation individuelle dans l’ordre du scroll | Toutes les cartes visibles |
| Calendrier de démonstration | Expliquer les catégories et les vues | Étape 01 active | Un accent discret accompagne la grille, sans déplacer les rendez-vous réels | Accent bref, environ 240 ms | Vue lisible, navigation tactile | État sélectionné statique |
| Transition entre étapes | Relier texte et véritable page de l’app | Étape entrée dans la zone centrale ou clic | Fondu court 140–180 ms ; déplacement de 4 px maximum ; pas de changement de hauteur brutal | Un écran à la fois | Navigation par boutons ; pas de long écran épinglé | Changement instantané sur action ; parcours manuel prioritaire |
| Validation d’une tâche | Montrer une action réelle | Clic / clavier sur la case | État coché et compteur mis à jour ; accent 160–200 ms | Réponse immédiate | Même comportement tactile | État final instantané, information identique |
| Apparition du film | Signaler une séquence optionnelle | Première entrée du bloc | Échelle 0,98 → 1 et perspective limitée ; stabilisation avant interaction | 350–500 ms, décélération | Pas d’inclinaison | Lecteur fixe |
| Flèche du film | Relier le texte au bouton de lecture | Scroll sur environ 180–260 px pendant l’entrée du bloc | Tracé SVG 0 → 100 %, puis pointe ; progression maximale mémorisée jusqu’au démontage | Une seule fois, aucune boucle ni disparition en remontant | Tracé plus court, orienté vers le lecteur placé dessous | Flèche entière immédiatement visible |
| Lumière du lecteur | Souligner le produit au survol | Pointeur fin ; lecteur arrêté | Halo de faible opacité et inclinaison plafonnée à ±2° | Suit la souris, recentrage 200 ms | Halo fixe ou absent | Halo fixe, aucun déplacement |
| Boutons / liens | Confirmer l’interactivité | Survol, focus, clic | Soulignement ou bordure, flèche de 2 px, pression de 1 px | 120–160 ms | Retour de pression bref | Couleur / bordure uniquement, focus visible |
| Conclusion | Diriger vers l’action finale | Entrée dans la fenêtre | Mio et le visuel se mettent en place en 400 ms ; bouton immédiatement accessible | Une arrivée, pas de constellation en rotation constante | Visuel après le texte et le CTA | Composition statique |

### Coordination

Le pilote d’animation existant doit rester la source de l’état pause et de la préférence `prefers-reduced-motion`. Les nouveaux composants observent cet état ; ils ne créent pas un deuxième bouton de pause contradictoire.

Suspendre les effets hors écran, quand l’onglet est masqué et pendant la lecture du film. Retirer tous les écouteurs et annuler les `requestAnimationFrame` au démontage. Utiliser des écouteurs de scroll passifs et regrouper les mesures dans une seule frame. Éviter de mesurer les dimensions après chaque écriture de style.

## 6. Mobile, clavier et performance

- À faible largeur, empiler texte puis produit. Ne pas réduire toute l’interface à une image illisible : adapter le cadre et conserver les vrais contrôles.
- Limiter les hauteurs épinglées à l’espace disponible. Un écran court ou un zoom du navigateur ne doit pas emprisonner le lecteur dans la démonstration.
- Garder trois sélecteurs d’étapes visibles et utilisables au clavier. Utiliser des boutons sémantiques, un état de sélection annoncé et un focus contrasté. Ne pas envoyer de nombreuses annonces vocales pendant le scroll.
- Cibles tactiles d’au moins 44 px lorsque possible ; pas d’information uniquement disponible au survol.
- Avec réduction des mouvements ou pause, désactiver les rotations, le zoom au scroll et le suivi de souris. Garder les titres, flèches et étapes complets. L’interaction réelle de la tâche fonctionne toujours.
- Sans JavaScript, les textes, prix affichés côté page, liens essentiels et poster restent lisibles. La démonstration peut rester sur le premier écran plutôt que masquer le produit.
- Conserver les dimensions des images et du lecteur afin d’éviter les sauts de mise en page. Réutiliser les fichiers locaux ; aucun asset 3D lourd nécessaire.
- Le contenu principal ne dépend pas du téléchargement du film. Conserver le chargement à la demande et la lecture volontaire ; ni autoplay sonore ni téléchargement anticipé de plusieurs vidéos.
- Prévoir un contrôle navigateur sur desktop et mobile : overflow horizontal, contraste clair/sombre, focus clavier, pause, reduced motion, changement d’étape, sous-titres, lecture et retour vers le CTA.

## 7. Ressources disponibles et informations manquantes

| Ressource | Disponible | Utilisation / suite |
|---|---|---|
| Logo Mio | `public/tymio-logo.png` | Personnage, identité, repère de l’assistant ; conserver son dessin et ses proportions. |
| Film de présentation | `public/media/tymio-presentation.mp4` et lecteur `components/promo-video.tsx` | Réutiliser le film ; vérifier la cohérence des promesses si le montage est modifié. |
| Accessibilité du film | Poster, sous-titres et transcription déjà reliés au lecteur | Conserver ces alternatives lors du changement de composition. |
| Interface | `CalendarView`, `ItemList`, `MioHero`, styles des groupes | Source des démonstrations ; pas besoin de faux écran ni de capture de données personnelles. |
| Mouvement | `components/marketing-motion.tsx`, `components/marketing-film.tsx` et styles marketing | Étendre les états existants, éviter des systèmes concurrents. |
| Photos | Aucune nécessaire pour ce concept | Le produit et Mio suffisent ; éviter des photos décoratives qui diluent le propos. |
| Modèle 3D | Aucun requis | Perspective CSS avec rendu 2D de secours. Un vrai modèle ne se justifie que pour un usage ultérieur précis. |
| Références Pinterest | Quatre vidéos consultées | Analyse et transposition consignées en section 2. |
| Avis | Aucun témoignage vérifié fourni | Champs à compléter avant publication : citation exacte, nom autorisé, contexte, consentement. Aucun avis fictif. |
| Commercialisation | Catalogue et politique d’essai présents ; ouverture non validée ici | Confirmer la date d’ouverture, la configuration réelle des comptes et de Stripe avant de changer les mentions publiques. |
| Positionnement | Fonctions connues, cible marketing déduite | Valider ultérieurement la cible prioritaire et les objections avec des retours utilisateurs réels. |

## 8. Critères de réception

Le premier écran explique en quelques secondes qu’il s’agit d’un calendrier avec tâches, groupes et assistant Mio. Les trois bénéfices trouvent chacun une preuve dans l’aperçu. La personne peut ignorer le mouvement, choisir chaque étape, utiliser le calendrier et cocher une tâche d’exemple. Le film reste volontaire et stable pendant la lecture. Le scroll ne prend jamais le contrôle du navigateur.

La page ne publie ni faux témoignage, ni nombre d’utilisateurs inventé, ni disponibilité commerciale non vérifiée. Les prix proviennent du catalogue existant. L’essai de 7 jours n’est jamais présenté comme une offre gratuite permanente. La livraison doit distinguer les améliorations effectivement implémentées de ce storyboard et des éléments encore à fournir.


## 9. Réalisation et vérification

La réalisation comprend la nouvelle structure de page, trois bénéfices illustrés, la démonstration en trois étapes avec les composants de l’application, les lumières de survol et la suppression des boucles décoratives permanentes de la scène Mio et de la conclusion. Le film, sa narration et ses sous-titres sont conservés ; cette intervention ne remonte pas le fichier vidéo.

La scène initiale révèle la demande en 600 ms, Mio en 700 ms et le rendez-vous en 650 ms, puis se stabilise. Les blocs se révèlent sur environ 30 % de la hauteur de fenêtre, une seule fois. Les détails des cartes suivent ce même progrès avec 70/140 ms de décalage. Les titres conservent le zoom doux du site. La flèche mémorise le plus grand progrès et ne se redessine pas en remontant. La transition de vue dure 320 ms avec 7 px d’élévation ; elle est retirée avec la pause ou la réduction des mouvements.

Le parcours épinglé est réservé aux écrans d’au moins 1 100 × 820 px. Ailleurs, trois boutons remplacent le récit long. Les halos suivent uniquement un pointeur fin et sont retirés sur tactile ou avec réduction des mouvements. Les contrôles de l’application ne sont pas inclinés par le halo.

Contrôles réalisés : TypeScript, absence d’erreur de diff, rendu desktop clair et sombre, largeur mobile 390 px sans débordement horizontal, sélection des vues, validation d’une tâche au clavier (compteurs mis à jour), ouverture d’un événement de groupe et pause des effets. La compatibilité reduced-motion a été revue dans le code ; aucun test sur un appareil physique n’est revendiqué.
