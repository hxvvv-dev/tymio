Je souhaite transformer **Tempo** en un véritable **SaaS grand public multi-utilisateurs**, accessible depuis le web et potentiellement depuis une application mobile.

Tempo doit devenir un assistant personnel intelligent centré sur :

- l’organisation du temps ;
- le calendrier ;
- les rendez-vous ;
- les tâches ;
- la planification intelligente ;
- les rappels ;
- les automatisations ;
- et, pour les utilisateurs Premium, la **gestion intelligente des e-mails et documents administratifs et financiers grâce à l’IA**.

L’objectif est de conserver autant que possible le design, l’identité visuelle et les fonctionnalités déjà existantes de Tempo, mais de faire évoluer complètement son architecture afin que plusieurs utilisateurs puissent créer leur propre compte, payer un abonnement, retrouver leurs données personnelles depuis n’importe quel appareil et utiliser un assistant IA capable d’agir sur leur calendrier, leurs tâches et leurs documents.

---

# 1. PAGE D’ACCUEIL PUBLIQUE

Lorsqu’une personne arrive sur Tempo, elle doit accéder à une **landing page publique**, sans avoir besoin de se connecter.

Cette page doit présenter clairement :

- ce qu’est Tempo ;
- son utilité ;
- ses principales fonctionnalités ;
- la gestion intelligente du calendrier ;
- la gestion des rendez-vous ;
- la gestion des tâches ;
- l’assistant IA ;
- les automatisations ;
- la gestion intelligente des documents et e-mails en Premium ;
- les avantages de Tempo ;
- les différentes offres tarifaires.

Ajouter des CTA visibles :

- **Commencer gratuitement**
- **Créer un compte**
- **Se connecter**
- **Découvrir Tempo**

Lorsqu’un visiteur non connecté tente d’accéder à une fonctionnalité privée, il doit automatiquement être redirigé vers la page de connexion ou de création de compte.

---

# 2. CRÉATION DE COMPTE ET CONNEXION

L’utilisation complète de Tempo nécessite un compte utilisateur.

Proposer plusieurs méthodes :

- connexion avec Google ;
- connexion avec Apple ;
- inscription classique par e-mail et mot de passe.

Prévoir également :

- connexion ;
- déconnexion ;
- maintien sécurisé de la session ;
- mot de passe oublié ;
- réinitialisation du mot de passe ;
- vérification de l’adresse e-mail si nécessaire ;
- suppression du compte ;
- gestion du profil.

Les mots de passe ne doivent jamais être stockés en clair.

Utiliser un système d’authentification sécurisé comme **Supabase Auth** ou une solution équivalente.

---

# 3. ARCHITECTURE MULTI-UTILISATEURS

Tempo doit devenir une véritable application multi-utilisateurs.

Chaque utilisateur possède un identifiant unique :

`user_id`

Toutes les données doivent obligatoirement être associées à cet identifiant.

Exemple :

Utilisateur A  
→ Calendrier A  
→ Rendez-vous A  
→ Tâches A  
→ E-mails connectés A  
→ Documents A  
→ Préférences A

Utilisateur B  
→ Calendrier B  
→ Rendez-vous B  
→ Tâches B  
→ E-mails connectés B  
→ Documents B  
→ Préférences B

Un utilisateur ne doit jamais pouvoir consulter ou modifier les informations d’un autre utilisateur.

Mettre en place les règles de sécurité nécessaires au niveau de la base de données et du backend.

---

# 4. BASE DE DONNÉES

Utiliser de préférence :

**PostgreSQL / Supabase**

Créer une architecture évolutive.

Exemple de tables :

## users

- id
- email
- first_name
- last_name
- avatar_url
- auth_provider
- subscription_plan
- subscription_status
- stripe_customer_id
- created_at
- updated_at

## calendars

- id
- user_id
- name
- color
- external_calendar_id
- provider
- created_at

## events

- id
- user_id
- calendar_id
- title
- description
- location
- start_date
- start_time
- end_date
- end_time
- status
- reminder
- created_at
- updated_at

## tasks

- id
- user_id
- title
- description
- priority
- deadline
- duration
- status
- completed_at
- created_at

## appointments

- id
- user_id
- title
- contact_name
- contact_email
- contact_phone
- date
- start_time
- end_time
- location
- notes
- created_at

## user_preferences

- id
- user_id
- working_hours
- preferred_working_times
- notification_settings
- planning_preferences
- timezone
- language
- AI_preferences

## subscriptions

- id
- user_id
- stripe_customer_id
- stripe_subscription_id
- plan
- status
- start_date
- renewal_date
- cancellation_date

## connected_mailboxes

- id
- user_id
- provider
- email_address
- provider_account_id
- connection_status
- last_sync_at
- initial_scan_completed
- created_at
- updated_at

## imported_emails

- id
- user_id
- mailbox_id
- provider_message_id
- thread_id
- sender
- subject
- received_at
- category
- importance
- processing_status
- created_at

## documents

- id
- user_id
- mailbox_id
- source_email_id
- document_type
- document_name
- sender
- document_date
- amount
- organization
- category
- storage_url
- file_hash
- created_at

## ai_usage

- id
- user_id
- action_type
- model_used
- input_tokens
- output_tokens
- estimated_cost
- created_at

Ces tables doivent permettre une séparation stricte des données entre utilisateurs.

---

# 5. PERSISTANCE ET SYNCHRONISATION DES DONNÉES

Les informations utilisateur ne doivent pas être uniquement conservées dans le navigateur ou dans le local storage.

Toutes les données importantes doivent être sauvegardées côté serveur.

Un utilisateur doit pouvoir :

- utiliser Tempo sur son ordinateur ;
- fermer l’application ;
- revenir plusieurs jours plus tard ;
- utiliser Tempo sur un autre ordinateur ou smartphone ;
- se reconnecter ;

et retrouver automatiquement :

- son calendrier ;
- ses rendez-vous ;
- ses tâches ;
- ses documents ;
- ses boîtes mail connectées ;
- ses paramètres ;
- ses préférences ;
- son historique.

---

# 6. CALENDRIER TEMPO

Le calendrier doit devenir une fonctionnalité centrale.

Permettre :

- création d’événements ;
- modification ;
- suppression ;
- événements récurrents ;
- rappels ;
- différentes vues : jour, semaine, mois ;
- catégories ;
- couleurs ;
- rendez-vous ;
- tâches programmées.

Prévoir progressivement la synchronisation avec :

- Google Calendar ;
- Microsoft Outlook Calendar ;
- Apple Calendar si techniquement possible.

Éviter les doublons lors des synchronisations.

---

# 7. ASSISTANT IA TEMPO

Tempo doit intégrer un véritable **assistant personnel intelligent**.

Utiliser l’API OpenAI côté serveur.

Ne jamais exposer la clé API OpenAI dans le frontend.

Utiliser de préférence une architecture basée sur des appels structurés et du function calling.

L’assistant doit comprendre le langage naturel.

Exemples :

« Ajoute un rendez-vous avec Paul mardi à 15h pendant une heure. »

« Qu’est-ce que j’ai demain ? »

« Trouve-moi deux heures libres cette semaine. »

« Organise ma journée de demain. »

« J’ai besoin d’une séance de sport de 45 minutes cette semaine. »

« Décale ce qui peut l’être afin de me libérer vendredi après-midi. »

« Rappelle-moi de contacter Pierre si je n’ai pas de réponse dans trois jours. »

« Quelles sont mes priorités cette semaine ? »

Pour les utilisateurs Premium :

« Recherche mes dernières factures. »

« Récupère mes nouveaux documents administratifs. »

« Est-ce que j’ai reçu ma facture EDF ? »

« Montre-moi mes factures d’assurance des six derniers mois. »

« Quels nouveaux documents financiers ai-je reçus cette semaine ? »

---

# 8. L’IA NE DOIT PAS MODIFIER DIRECTEMENT LES DONNÉES

L’IA doit comprendre ce que souhaite faire l’utilisateur mais les actions doivent être exécutées par le backend de Tempo.

Exemple :

Utilisateur :

« Ajoute dentiste jeudi à 14h pendant 45 minutes. »

L’IA retourne une action structurée.

Le backend doit ensuite :

1. vérifier que l’utilisateur est connecté ;
2. récupérer son `user_id` ;
3. contrôler la demande ;
4. vérifier les éventuels conflits ;
5. exécuter l’action ;
6. enregistrer les données ;
7. retourner le résultat à l’assistant.

Le même principe doit être appliqué aux e-mails.

L’IA ne doit jamais disposer directement des identifiants ou mots de passe des boîtes mail.

---

# 9. FUNCTION CALLING

Créer des fonctions/outils utilisables par Tempo AI.

Par exemple :

`create_event()`

`update_event()`

`delete_event()`

`get_calendar_events()`

`find_available_slots()`

`create_task()`

`update_task()`

`complete_task()`

`create_reminder()`

`get_daily_summary()`

`get_weekly_summary()`

Pour le module e-mail Premium :

`connect_mailbox()`

`sync_mailbox()`

`initial_mailbox_scan()`

`get_new_emails()`

`classify_email()`

`extract_documents()`

`search_documents()`

`get_financial_documents()`

`get_administrative_documents()`

`check_document_duplicate()`

Chaque fonction doit fonctionner uniquement avec les données du compte connecté.

Le `user_id` doit provenir de la session authentifiée côté serveur.

---

# 10. STRATÉGIE IA POUR RESTER RENTABLE

Ne pas utiliser systématiquement le modèle d’IA le plus puissant.

Mettre en place un routeur IA automatique.

L’utilisateur ne voit qu’un seul assistant :

**Tempo AI**

Pour les demandes simples :

- création de rendez-vous ;
- classification d’un e-mail ;
- extraction d’une facture ;
- recherche d’un document ;
- création d’une tâche ;

utiliser un modèle rapide et économique.

Pour les demandes complexes :

- réorganisation complète d’une semaine ;
- synthèse de nombreux documents ;
- analyse de plusieurs contraintes ;
- traitement nécessitant davantage de raisonnement ;

utiliser un modèle plus puissant.

Prévoir les noms des modèles dans des variables de configuration :

`AI_DEFAULT_MODEL`

`AI_ADVANCED_MODEL`

L’objectif est que la très grande majorité des actions utilisent le modèle économique.

---

# 11. CONTEXTE IA

Ne jamais envoyer systématiquement toute la base de données utilisateur à l’IA.

Le backend doit sélectionner uniquement les informations nécessaires.

Pour les e-mails, éviter également d’envoyer toute la boîte mail à l’IA.

Le fonctionnement doit être :

1. récupération technique des e-mails pertinents ;
2. filtrage ;
3. classification ;
4. extraction des informations nécessaires ;
5. transmission à l’IA uniquement lorsque cela apporte une valeur réelle.

Cela doit permettre :

- de réduire les coûts ;
- de protéger les données ;
- d’améliorer les performances ;
- de réduire la consommation de tokens.

---

# 12. MÉMOIRE ET PERSONNALISATION

Tempo doit progressivement comprendre les habitudes de son utilisateur.

Exemples :

- horaires habituels ;
- durée habituelle des rendez-vous ;
- préférences ;
- priorités ;
- catégories de documents importantes ;
- organismes fréquemment utilisés ;
- types de documents recherchés.

Les préférences importantes doivent être enregistrées dans la base de données.

---

# 13. NOUVELLE FONCTIONNALITÉ PREMIUM : TEMPO MAIL & DOCUMENTS

Je souhaite ajouter à **Tempo Premium** une fonctionnalité majeure permettant à l’utilisateur de connecter **une ou plusieurs adresses e-mail** à son compte Tempo.

Cette fonctionnalité doit permettre à Tempo de devenir un véritable **assistant administratif et financier personnel**.

L’objectif n’est pas de créer une nouvelle boîte mail classique.

Tempo doit analyser les e-mails reçus afin d’identifier, récupérer, centraliser, organiser et classer uniquement les informations et documents réellement utiles.

## Connexion de plusieurs boîtes mail

L’utilisateur Premium doit pouvoir connecter plusieurs comptes e-mail.

Prévoir en priorité :

- Gmail / Google ;
- Outlook / Microsoft ;
- éventuellement d’autres fournisseurs compatibles.

Utiliser dans la mesure du possible des connexions sécurisées de type OAuth.

Ne jamais demander à l’utilisateur de transmettre directement son mot de passe de messagerie à Tempo lorsque le fournisseur permet une authentification sécurisée.

Chaque boîte mail connectée doit être liée au `user_id`.

L’utilisateur doit pouvoir :

- ajouter une adresse ;
- connecter plusieurs adresses ;
- voir quelles adresses sont connectées ;
- désactiver une connexion ;
- supprimer une connexion ;
- lancer manuellement une synchronisation.

---

# 14. SCAN INITIAL DES BOÎTES MAIL

Lors de la première connexion d’une adresse e-mail, proposer à l’utilisateur :

**« Analyser mes anciens e-mails »**

Cette fonction doit permettre d'effectuer un **scan initial de la boîte mail** afin de retrouver les anciens e-mails et documents correspondant aux catégories suivies par Tempo.

Le scan peut rechercher notamment :

### Administratif

- assurances ;
- impôts ;
- organismes publics ;
- sécurité sociale ;
- mutuelle ;
- contrats ;
- abonnements ;
- énergie ;
- eau ;
- télécommunications ;
- logement ;
- banque ;
- documents officiels.

### Financier

- factures ;
- relevés ;
- avis de prélèvement ;
- échéanciers ;
- remboursements ;
- justificatifs de paiement ;
- quittances ;
- reçus ;
- confirmations de paiement ;
- documents bancaires ;
- attestations ;
- factures d’achat.

L’utilisateur doit pouvoir choisir la période du scan :

- 3 derniers mois ;
- 6 derniers mois ;
- 12 derniers mois ;
- plusieurs années ;
- ou toute la boîte mail si techniquement raisonnable.

Ce scan doit fonctionner en tâche de fond côté serveur, de manière sécurisée et optimisée.

---

# 15. RÉCUPÉRATION DES NOUVEAUX DOCUMENTS

Après le scan initial, Tempo ne doit pas recommencer l’analyse complète de la boîte mail à chaque utilisation.

Le système doit mémoriser :

`last_sync_at`

ou utiliser les mécanismes de synchronisation incrémentale proposés par les fournisseurs de messagerie.

À chaque nouvelle synchronisation, Tempo doit analyser uniquement :

**les nouveaux e-mails reçus depuis la dernière synchronisation.**

Lorsqu’un utilisateur demande par exemple :

« Récupère mes nouveaux documents. »

Tempo doit :

1. identifier toutes les boîtes mail connectées ;
2. vérifier la date ou l’identifiant de dernière synchronisation ;
3. récupérer uniquement les nouveaux messages ;
4. analyser les messages pertinents ;
5. extraire les documents utiles ;
6. les classer ;
7. vérifier qu’ils n’existent pas déjà ;
8. enregistrer uniquement les nouveaux éléments ;
9. indiquer clairement à l’utilisateur ce qui a été trouvé.

Exemple :

**3 nouveaux documents trouvés :**

- Facture EDF – 126,40 €
- Attestation d’assurance habitation
- Facture Orange – 42,99 €

---

# 16. RÈGLE ABSOLUE : AUCUN DOUBLON

Il est **très important que Tempo ne crée jamais plusieurs fois le même e-mail ou le même document**.

La gestion anti-doublons doit être prévue dès la conception de l’architecture.

Ne pas uniquement comparer le nom du document.

Utiliser plusieurs identifiants lorsque cela est possible.

Pour les e-mails :

- identifiant unique fourni par Gmail / Microsoft / fournisseur ;
- `provider_message_id` ;
- identifiant de boîte ;
- éventuellement `thread_id`.

Pour les pièces jointes :

- empreinte cryptographique du fichier ;
- par exemple SHA-256 ;
- taille du fichier ;
- nom ;
- date ;
- source.

Créer par exemple :

`file_hash`

Avant d’enregistrer un document, vérifier systématiquement s’il existe déjà.

La logique doit empêcher les doublons même si :

- l’utilisateur relance plusieurs fois une synchronisation ;
- le même scan est exécuté deux fois ;
- Tempo redémarre ;
- une opération échoue puis reprend ;
- l’utilisateur demande plusieurs fois « récupère mes nouveaux documents ».

**La synchronisation doit être idempotente.**

Une même information analysée plusieurs fois ne doit créer qu’un seul enregistrement.

---

# 17. CLASSIFICATION INTELLIGENTE

Tempo AI doit automatiquement classer les documents.

Créer par exemple les catégories suivantes :

**Administratif**
- impôts ;
- assurance ;
- santé ;
- logement ;
- énergie ;
- télécommunications ;
- automobile ;
- organismes publics ;
- contrats.

**Finances**
- factures ;
- banque ;
- paiements ;
- remboursements ;
- abonnements ;
- achats ;
- échéanciers.

L’IA peut également identifier :

- organisme ;
- date ;
- montant ;
- numéro de facture ;
- échéance ;
- type de document ;
- catégorie ;
- objet ;
- niveau d’importance.

L’utilisateur doit néanmoins pouvoir corriger manuellement une mauvaise classification.

---

# 18. ESPACE DOCUMENTS

Créer dans Tempo un nouvel espace :

**Documents**

L’interface doit être claire, simple et non ressembler à une boîte mail classique.

L’objectif est de présenter uniquement les éléments importants.

Prévoir :

### Tous

Tous les documents.

### Administratif

Documents administratifs.

### Finances

Documents financiers.

### Factures

Toutes les factures.

### À traiter

Documents nécessitant une action.

### Récents

Derniers documents récupérés.

Ajouter :

- moteur de recherche ;
- filtres ;
- tri par date ;
- tri par montant ;
- tri par organisme ;
- tri par catégorie.

---

# 19. RECHERCHE EN LANGAGE NATUREL

Tempo AI doit permettre de rechercher les documents de manière naturelle.

Exemples :

« Retrouve ma dernière facture EDF. »

« Combien ai-je payé à Orange depuis janvier ? »

« Montre-moi toutes mes factures d’assurance. »

« Retrouve mon attestation d’assurance habitation. »

« Est-ce que j’ai reçu ma facture d’électricité ce mois-ci ? »

« Quels documents administratifs ai-je reçus cette semaine ? »

« Récupère tous mes nouveaux documents. »

« Retrouve la facture de 129 € reçue le mois dernier. »

Tempo doit rechercher dans la base déjà indexée avant d’interroger inutilement les boîtes mail.

---

# 20. DÉTECTION DES DOCUMENTS IMPORTANTS

Tempo peut également signaler les documents nécessitant une action.

Exemples :

- facture arrivant à échéance ;
- document à signer ;
- renouvellement de contrat ;
- paiement attendu ;
- document fiscal ;
- attestation importante.

Exemple :

**Tempo a détecté une facture de 126,40 € à régler avant le 18 octobre.**

L’utilisateur peut alors demander :

« Ajoute-moi un rappel trois jours avant. »

Tempo doit pouvoir créer automatiquement le rappel dans son calendrier.

Cela permet de relier :

**e-mails → documents → IA → tâches → calendrier**

---

# 21. AUTOMATISATIONS

Prévoir une architecture permettant progressivement de créer des automatisations.

Exemples :

« Tous les dimanches soir, prépare-moi ma semaine. »

« Tous les matins, affiche-moi mon programme. »

« Rappelle-moi de contacter un client trois jours après mon rendez-vous. »

« Préviens-moi si ma journée contient trop de rendez-vous. »

Pour les Premium :

« Recherche mes nouveaux documents tous les jours. »

« Préviens-moi lorsqu’une nouvelle facture importante arrive. »

« Crée automatiquement un rappel lorsqu’une facture comporte une date limite. »

« Préviens-moi lorsqu’un document administratif important est reçu. »

Ces automatisations doivent être optionnelles et configurables par l’utilisateur.

---

# 22. NOTIFICATIONS

Prévoir :

- notifications dans l’application ;
- e-mails ;
- notifications push dans une future application mobile.

Exemple :

**Tempo a trouvé 4 nouveaux documents importants.**

Ou :

**Nouvelle facture EDF – 126,40 € – échéance le 18 octobre.**

L’utilisateur choisit les notifications qu’il souhaite recevoir.

---

# 23. MODÈLE ÉCONOMIQUE

Tempo doit fonctionner avec un système d’abonnement.

Utiliser **Stripe** pour gérer :

- paiements ;
- abonnements ;
- renouvellements ;
- factures ;
- annulations ;
- changement d’offre ;
- échecs de paiement.

Ne jamais stocker directement les coordonnées bancaires dans Tempo.

---

# 24. OFFRES TEMPO

## TEMPO FREE

**0 €**

Inclure :

- compte utilisateur ;
- calendrier Tempo ;
- création manuelle d’événements ;
- création manuelle de tâches ;
- nombre limité d’actions IA.

Par exemple :

**10 actions IA par mois.**

La connexion de boîtes mail et la gestion intelligente des documents ne sont pas incluses.

---

# 25. TEMPO PREMIUM

### 8,99 € / mois

ou

### 89,99 € / an

Inclure :

- calendrier complet ;
- événements illimités ;
- tâches illimitées ;
- rendez-vous illimités ;
- Tempo AI ;
- planification intelligente ;
- synchronisation calendrier ;
- sauvegarde cloud ;
- accès multi-appareils ;
- rappels ;
- résumés quotidiens ;
- résumés hebdomadaires ;
- automatisations principales.

Et surtout le module :

## Tempo Mail & Documents

Permettant :

- connexion d’une ou plusieurs adresses e-mail ;
- scan initial des anciens e-mails ;
- récupération des documents administratifs ;
- récupération des documents financiers ;
- récupération des factures ;
- analyse intelligente ;
- classification automatique ;
- stockage sécurisé ;
- recherche par IA ;
- récupération des nouveaux documents ;
- synchronisation incrémentale ;
- système anti-doublons ;
- recherche en langage naturel ;
- création de rappels à partir de documents.

Cette fonctionnalité doit constituer **un argument majeur de l’offre Premium**.

---

# 26. TEMPO PRO

Prévoir ultérieurement :

### 14,99 € / mois

ou

### 149,99 € / an

Avec éventuellement :

- davantage de boîtes mail ;
- volume documentaire supérieur ;
- IA avancée ;
- analyse financière plus poussée ;
- automatisations avancées ;
- statistiques ;
- intégrations professionnelles ;
- assistant vocal ;
- personnalisation avancée.

---

# 27. ESSAI GRATUIT

Prévoir éventuellement :

**14 jours gratuits de Tempo Premium.**

L’utilisateur doit pouvoir tester notamment :

- Tempo AI ;
- synchronisation calendrier ;
- connexion d’une boîte mail ;
- analyse de ses documents.

---

# 28. CONTRÔLE DES COÛTS

Tempo doit suivre les coûts associés à chaque utilisateur.

Inclure notamment :

- appels IA ;
- tokens ;
- modèle utilisé ;
- nombre d’e-mails analysés ;
- nombre de documents traités ;
- stockage utilisé ;
- nombre de synchronisations.

Il ne faut pas utiliser l’IA inutilement sur chaque e-mail.

Utiliser en priorité :

1. règles techniques ;
2. filtres ;
3. métadonnées ;
4. détection simple ;
5. puis IA lorsque réellement nécessaire.

Cela est essentiel pour préserver la rentabilité du SaaS.

---

# 29. DASHBOARD ADMINISTRATEUR

Créer un espace administrateur sécurisé.

Afficher :

- nombre d’utilisateurs ;
- utilisateurs actifs ;
- abonnés Premium ;
- abonnés Pro ;
- MRR ;
- ARR ;
- désabonnements ;
- coûts OpenAI ;
- stockage ;
- nombre d’e-mails analysés ;
- nombre de documents indexés ;
- coût moyen par utilisateur.

Le contenu privé des utilisateurs ne doit pas être librement accessible depuis l’administration.

---

# 30. SÉCURITÉ DES E-MAILS ET DOCUMENTS

Cette partie est particulièrement importante.

Les e-mails et documents peuvent contenir des informations sensibles.

Mettre en place :

- OAuth lorsque possible ;
- chiffrement des tokens de connexion ;
- stockage sécurisé ;
- HTTPS ;
- contrôle d’accès ;
- expiration et renouvellement des tokens ;
- suppression complète lorsqu’une boîte mail est déconnectée si l’utilisateur le demande ;
- traçabilité des opérations ;
- séparation stricte des utilisateurs.

Ne jamais exposer les tokens OAuth dans le frontend.

Tempo ne doit demander que les permissions strictement nécessaires.

---

# 31. RGPD ET CONFIDENTIALITÉ

Prévoir :

- politique de confidentialité ;
- consentement clair avant analyse d’une boîte mail ;
- explication des informations consultées ;
- possibilité de déconnecter une boîte mail ;
- suppression des données importées ;
- téléchargement des données ;
- suppression du compte ;
- minimisation des données ;
- respect du RGPD.

L’utilisateur doit toujours garder le contrôle de ses informations.

---

# 32. EXPÉRIENCE UTILISATEUR

L’expérience doit rester extrêmement simple.

L’utilisateur ne doit jamais avoir l’impression de manipuler une API, un serveur ou une base de données.

Il voit simplement :

**Tempo**

**Tempo AI**

**Calendrier**

**Tâches**

**Documents**

Par exemple :

Utilisateur :

« Récupère mes nouveaux documents. »

Tempo :

**J’ai analysé vos 3 boîtes mail.  
J’ai trouvé 4 nouveaux documents :**

- Facture EDF – 126,40 €
- Facture Orange – 42,99 €
- Attestation assurance habitation
- Avis de remboursement

**Aucun doublon détecté.**

---

# 33. PARCOURS UTILISATEUR

Le parcours idéal :

**Landing page**

↓

**Créer un compte**

↓

Google / Apple / e-mail

↓

**Onboarding**

↓

Connexion éventuelle du calendrier

↓

**Dashboard Tempo**

↓

Calendrier + tâches + Tempo AI

↓

Passage Premium

↓

Possibilité de connecter ses adresses e-mail

↓

**Scan initial**

↓

Tempo analyse les messages pertinents

↓

Classe les documents

↓

Création de l’espace Documents

↓

À chaque synchronisation suivante :

**uniquement les nouveaux éléments sont analysés.**

---

# 34. ONBOARDING PREMIUM MAIL

Lorsque l’utilisateur Premium active Tempo Mail pour la première fois :

### Étape 1

**Connectez votre boîte mail**

### Étape 2

**Que souhaitez-vous retrouver ?**

Cases possibles :

- Factures
- Banque
- Assurances
- Impôts
- Santé
- Logement
- Télécommunications
- Tous mes documents administratifs

### Étape 3

**Jusqu’où souhaitez-vous remonter ?**

- 3 mois
- 6 mois
- 1 an
- 2 ans
- Tout analyser

### Étape 4

Tempo lance le scan.

### Étape 5

Afficher :

**Analyse terminée**

Par exemple :

**247 documents importants retrouvés**

avec répartition par catégorie.

---

# 35. ÉVOLUTIVITÉ

Construire Tempo afin de pouvoir ajouter progressivement :

- iOS ;
- Android ;
- assistant vocal ;
- partage ;
- familles ;
- entreprises ;
- équipes ;
- API Tempo ;
- OCR ;
- import manuel de documents ;
- photographie/scanner un document ;
- stockage documentaire ;
- automatisations avancées ;
- analyse des dépenses ;
- détection d’abonnements ;
- suivi d’échéances.

---

# 36. PRIORITÉS DE DÉVELOPPEMENT

Procéder progressivement.

### PHASE 1

Comptes, authentification, base de données et sécurité.

### PHASE 2

Calendrier, tâches et rendez-vous.

### PHASE 3

Tempo AI.

### PHASE 4

Stripe et abonnements.

### PHASE 5

Synchronisation des calendriers.

### PHASE 6

Tempo Mail & Documents :

- connexion Gmail / Outlook ;
- scan initial ;
- synchronisation incrémentale ;
- classification ;
- extraction ;
- anti-doublons ;
- espace Documents.

### PHASE 7

Automatisations et intelligence avancée.

---

# OBJECTIF FINAL

Tempo doit devenir bien plus qu’un calendrier.

Je souhaite construire un **véritable assistant personnel intelligent de gestion du quotidien**.

Tempo doit pouvoir gérer :

**Temps**

→ calendrier  
→ rendez-vous  
→ tâches  
→ disponibilités

et :

**Administratif**

→ e-mails  
→ factures  
→ documents  
→ échéances  
→ rappels

L’utilisateur doit pouvoir simplement demander :

« Tempo, organise-moi ma semaine. »

ou :

« Tempo, récupère tous les nouveaux documents importants que j’ai reçus. »

ou :

« Tempo, retrouve ma dernière facture EDF et rappelle-moi de la payer avant son échéance. »

Tempo doit alors comprendre la demande, rechercher les informations nécessaires, exécuter les actions autorisées et présenter le résultat de manière simple.

Le principe général doit être :

**E-mail reçu**

↓

**Tempo détecte s’il est pertinent**

↓

**Document identifié**

↓

**Vérification anti-doublon**

↓

**Classification**

↓

**Enregistrement sécurisé**

↓

**Tempo AI peut ensuite le retrouver**

↓

**Création éventuelle d’une tâche, d’un rappel ou d’un événement**

L’objectif final est d'obtenir une application :

**simple pour l’utilisateur, puissante techniquement, sécurisée, évolutive et économiquement rentable.**

Conserver impérativement autant que possible :

- le design existant ;
- la direction artistique ;
- l’expérience utilisateur ;
- les fonctionnalités déjà présentes dans Tempo.

Ne pas reconstruire inutilement ce qui fonctionne déjà.

Faire évoluer l’application existante progressivement et proprement, sans régression.

Le résultat final doit permettre à plusieurs utilisateurs de créer leur compte, souscrire à Tempo, connecter leurs calendriers et leurs boîtes mail, retrouver leurs informations personnelles et utiliser **Tempo AI comme véritable assistant intelligent de leur quotidien.**