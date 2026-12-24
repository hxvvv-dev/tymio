# Tymio Business — audit, architecture et plan de réalisation

**Document de conception et de suivi · relecture du 2 novembre 2026**
**Projet :** `/Users/augustin/Desktop/saas`  
**Périmètre de la première livraison :** fondations multi-entreprises, catalogue, stock simple, contacts, équipe, audit et consultation métier par Mio.

Ce document traduit le cahier des charges « Tymio Business — Transformation en ERP intelligent nouvelle génération » en architecture réalisable. Il complète le [dossier général de Tymio](../../TYMIO-ARCHITECTURE-ET-FEUILLE-DE-ROUTE.md), qui décrit le calendrier, les comptes, les documents, la voix, les offres et l’hébergement existants.

**Lecture des statuts :** « existant » désigne du code identifié dans le dépôt ; « phase 1 » désigne les fondations Business ; « cible » désigne une évolution à construire. La phase 1 a été publiée en pilote privé le 28 octobre. Les ajouts de reprise de données et de transmission du 2 novembre sont implémentés, recettés localement et compilés pour la production ; leur publication reste à confirmer dans le [rapport de continuité](RECETTE-CONTINUITE-2026-11-02.md). Aucun de ces statuts ne vaut ouverture commerciale, recette fournisseur ou conformité légale d’un module. Les résultats de tests doivent être associés à l’exécution et à la version réellement livrées.

## Sommaire

1. [La destination du produit](#1-la-destination-du-produit)
2. [Audit de l’existant](#2-audit-de-lexistant)
3. [Frontière de la phase 1](#3-frontière-de-la-phase-1)
4. [Architecture cible](#4-architecture-cible)
5. [Modèle relationnel](#5-modèle-relationnel)
6. [Identité, entreprises et permissions](#6-identité-entreprises-et-permissions)
7. [Règles de stock et cohérence](#7-règles-de-stock-et-cohérence)
8. [Tableau de bord et Mio](#8-tableau-de-bord-et-mio)
9. [Carte des modules et interactions](#9-carte-des-modules-et-interactions)
10. [Réutilisation des composants](#10-réutilisation-des-composants)
11. [Import, export et audit](#11-import-export-et-audit)
12. [Expérience utilisateur](#12-expérience-utilisateur)
13. [Backlog priorisé et critères d’acceptation](#13-backlog-priorisé-et-critères-dacceptation)
14. [Plan par phases](#14-plan-par-phases)
15. [Recette et limites de publication](#15-recette-et-limites-de-publication)
16. [Décisions à prendre avant les phases suivantes](#16-décisions-à-prendre-avant-les-phases-suivantes)

## 1. La destination du produit

Tymio conserve son espace personnel. **Tymio Business devient un second espace, destiné au fonctionnement d’une entreprise.** Un même utilisateur peut avoir son agenda personnel, être commercial dans une société et responsable dans une autre, sans que ces univers partagent implicitement leurs données.

La promesse cible est : **« Tymio organise l’entreprise. Mio l’aide à avancer. »** Elle suppose une chaîne complète et vérifiable : données métier exactes, droits appropriés, opérations traçables, puis assistance intelligente. Une interface agréable ne suffit pas à constituer un ERP.

### À quoi ressemble une première réussite

Un responsable crée son entreprise, ajoute des collaborateurs, renseigne des produits et des contacts, enregistre une entrée ou une sortie de stock, puis retrouve immédiatement les quantités et l’historique. Mio explique quels produits sont au seuil minimum ou en dessous et montre le calcul de réapprovisionnement. Un salarié d’une autre société ne peut consulter aucune de ces données. L’entrée de stock phase 1 est une saisie contrôlée ; le bon de réception fournisseur est prévu en phase 2.

### À quoi ressemble la cible complète

Une commande client peut réserver un stock, déclencher une proposition d’achat, être livrée puis facturée. La réception réelle fait entrer le stock, la facture fournisseur peut être rapprochée du bon de commande et de la réception, et le paiement constaté alimente les indicateurs financiers. Chaque transition conserve sa source, son auteur et les validations requises.

Les modules financiers, RH, logistiques et prédictifs ne sont pas présentés comme disponibles avant l’existence de ces opérations et de leurs tests.

## 2. Audit de l’existant

### Socle technique à conserver

| Partie | Ce qui existe | Réutilisation et limite |
|---|---|---|
| Application et serveur | React/TypeScript, conventions App Router, Vinext/Vite, Worker Cloudflare publié avec Sites | Ajouter un espace et des routes, sans réécrire le produit |
| Identité | Pilote ChatGPT ; parcours Supabase Auth préparé ; identité normalisée côté serveur | Réutiliser l’identité vérifiée, sans faire confiance à un identifiant envoyé par le navigateur |
| Données | D1/Drizzle ; portage métier Supabase ; fichiers privés R2 | D1 reste nécessaire pour plusieurs services, même avec Supabase |
| Calendrier | Rendez-vous, récurrences, conflits, versions, catégories, groupes, historique, exports | Base utile pour les plannings ; un groupe de calendrier ne constitue pas une entreprise |
| Tâches et organisation | Tâches, priorités, liste du jour, espace professionnel | Réutiliser plus tard via des liens métier explicites, sans copier les données privées |
| Documents et e-mails | Import, classement, métadonnées, Gmail/Outlook préparés, OCR optionnel | Ne pas verser les documents personnels dans une entreprise sans choix de l’utilisateur |
| Mio | Mascotte, conversation, dictée, synthèse navigateur, outils de lecture et propositions | Réutiliser l’interface ; créer des outils Business limités à l’entreprise et aux droits courants |
| Notifications | Inbox, Web Push, rappels et travaux serveur | Réutiliser les mécanismes après ajout d’événements Business et des destinataires autorisés |
| Interface | Thème clair/sombre, menus, dialogues, transitions, navigation mobile | Conserver la marque ; alléger les interactions de travail plutôt qu’ajouter des effets partout |
| Onboarding | Visite guidée et progression par utilisateur | Prévoir ensuite un parcours Business selon le rôle et les modules activés |
| Paiement | Checkout individuel Premium/Pro, portail, webhook et droits serveur | Ne pas assimiler ces abonnements à des licences Business |
| Entreprise actuelle | Calculateur d’effectif et sauvegarde d’une configuration tarifaire | Aucun Checkout collectif, aucune attribution de licences dans cet ancien calculateur |

Les détails et limites des fournisseurs externes sont documentés dans [le dossier général](../../TYMIO-ARCHITECTURE-ET-FEUILLE-DE-ROUTE.md) et [le guide d’activation](../saas/TYMIO-ACTIVATION.md). Leurs inventaires datés ne constituent pas une nouvelle lecture des réglages des fournisseurs.

### Écarts majeurs avant un ERP

- Le modèle personnel est centré sur l’utilisateur et le calendrier. Le contexte entreprise indépendant est apporté par la phase 1 publiée en pilote privé ; les deux espaces restent séparés.
- Les droits d’un membre de calendrier ne suffisent pas pour autoriser une sortie de stock, une facture ou une écriture comptable.
- Les objets clients, fournisseurs, produits, stocks et opérations commerciales doivent avoir leurs propres modèles et règles.
- Les données de vente, facture, paiement et écriture n’existent pas encore comme chaîne comptable Business. Aucun chiffre d’affaires ne peut être déduit du nombre de rendez-vous ou d’un prix de catalogue.
- Premium et Pro ont aujourd’hui des prix distincts mais des droits avancés communs. Les futurs packs Business doivent être spécifiés et contrôlés séparément.
- Le système n’a pas encore la preuve de fonctionnement à grande échelle, de restauration complète, ni de conformité comptable ou de facturation électronique.

### Code Business identifié pendant la réalisation

Les fichiers suivants existent au moment de cette relecture. Leur présence ne constitue pas à elle seule une validation de production ; les recettes datées indiquent les vérifications réalisées.

| Fichier ou route | Responsabilité observée |
|---|---|
| [`lib/business-domain.ts`](../../lib/business-domain.ts) | Types, commandes strictes, permissions, bornes, calculs de stock et min/max |
| [`lib/business-server.ts`](../../lib/business-server.ts) | Requêtes D1 limitées à l’entreprise, écritures, invitations, journal et export |
| [`app/api/business/route.ts`](../../app/api/business/route.ts) | `GET` état/liste, `GET ?companyId=…&export=1`, `POST` commandes ; session obligatoire et origine contrôlée pour les mutations |
| [`lib/business-mio.ts`](../../lib/business-mio.ts), [`app/api/business/mio/route.ts`](../../app/api/business/mio/route.ts) | Réponses déterministes en lecture sur l’état Business autorisé ; aucune mutation ni appel de modèle de langage |
| [`components/business-mio.tsx`](../../components/business-mio.tsx) | Conversation texte, dictée et synthèse selon les capacités du navigateur |
| [`app/business/page.tsx`](../../app/business/page.tsx), [`components/business-workspace.tsx`](../../components/business-workspace.tsx) | Point d’entrée, navigation, formulaires et tableaux du nouvel espace |
| [`lib/business-account.ts`](../../lib/business-account.ts) | Garde de suppression du compte propriétaire et nettoyage des appartenances d’un compte supprimé |
| [`lib/business-recovery-server.ts`](../../lib/business-recovery-server.ts), [`app/api/business/recovery/route.ts`](../../app/api/business/recovery/route.ts) | Instantané de reprise réservé au dirigeant et restauration atomique dans une nouvelle entreprise |
| [`lib/business-transfer-server.ts`](../../lib/business-transfer-server.ts), [`app/api/business/transfer/route.ts`](../../app/api/business/transfer/route.ts) | Demande, acceptation, refus et annulation de transmission ; validité de 48 heures et contrôle des versions |
| [`components/business-continuity.tsx`](../../components/business-continuity.tsx) | Téléchargement, aperçu de restauration et parcours de transmission dans les paramètres Business |
| [`lib/business-request.ts`](../../lib/business-request.ts) | Lecture JSON bornée en octets pendant le streaming, partagée par les routes Business |
| [`db/schema.ts`](../../db/schema.ts), migrations `0011` à `0013` | Sept tables métier initiales, table de reprise et table de transmissions ; identifiant de résolution pour les opérations rejouées |
| [`tests/business-mio.mjs`](../../tests/business-mio.mjs) | Scénarios Mio, permissions, seuils, absence de chiffres inventés, dépassement monétaire et route ; couverture distincte de la recette complète du backend |

Les inventaires, scénarios et critères ci-dessous restent à rapprocher du rapport de tests de la livraison. Ce document ne déclare pas une migration distante appliquée ou un déploiement réussi.

## 3. Frontière de la phase 1

| Inclus dans cette tranche de réalisation | Hors de cette tranche |
|---|---|
| Nouvel espace `/business`, accès personnel conservé | Remplacement de l’espace personnel |
| Création et sélection de plusieurs entreprises | Consolidation financière de sociétés |
| Membres, rôles, invitations et refus serveur | SSO/MFA d’entreprise complet, SCIM, organigramme RH |
| Produits : référence SKU, prix en centimes, seuils min/max | Variantes, lots, séries, péremption, photos et scans avancés |
| Quantités entières et mouvements de stock tracés | Multi-entrepôts, réservations, picking, transporteurs |
| Contacts clients et fournisseurs | Pipeline CRM, devis, commandes et contrats |
| Import/export JSON bornés et contrôle de l’entreprise | Migration universelle depuis tout ERP, import comptable certifié |
| Instantané produits/stock/contacts et reprise dans une copie | Sauvegarde exhaustive D1/R2/Auth avec historique et plan de reprise après sinistre |
| Transmission du dirigeant à un membre après acceptation | Clôture définitive d’entreprise et suppression d’un dirigeant seul |
| Tableau de bord sur les données réellement présentes | Chiffre d’affaires, marge réalisée, trésorerie et bilan |
| Mio connecté aux lectures métier et règles min/max | Prévision ML, commandes fournisseurs autonomes, agents financiers |
| Journal d’audit et protections contre les écritures concurrentes | Certification d’inaltérabilité ou archivage probant |

**La phase 1 n’active aucun nouveau prix Stripe.** Elle ne vend ni comptabilité, ni paie, ni connexion bancaire, ni facturation collective. Les noms Business Start, Business Pro et Business Enterprise restent des catégories de roadmap jusqu’à la définition du produit, de ses limites et de sa mise en service.

## 4. Architecture cible

### Un monolithe modulaire, avec des limites métier explicites

```mermaid
flowchart TB
    U[Utilisateur connecté] --> P[Espace personnel existant]
    U --> B[Espace Tymio Business]
    B --> C[Entreprise active + rôle affichés]
    C --> API[Routes Business côté serveur]
    API --> AUTH[Identité vérifiée + appartenance + permission]
    AUTH --> DOMAIN[Services métier et validations]
    DOMAIN --> DB[(D1 : données Business phase 1)]
    DOMAIN --> AUDIT[Audit + journal de mouvements]
    B --> MIO[Mio Business]
    MIO --> TOOLS[Outils de lecture autorisés]
    TOOLS --> AUTH
    P --> EXIST[Services personnels existants]
    EXIST --> STORE[(D1 / Supabase / R2 selon le module)]
```

Le navigateur fournit l’entreprise demandée ; le serveur vérifie à chaque opération que l’utilisateur authentifié en est membre et possède la permission. L’identifiant d’entreprise est un filtre de données et une frontière d’autorisation, pas une preuve d’accès.

### Choix de stockage de la première tranche

Les données Business de cette phase sont dans **D1**, avec un identifiant d’entreprise explicite. Cela reste vrai lorsque Supabase fournit l’identité ou les calendriers personnels. L’espace Business ne doit donc pas être décrit comme « protégé par les politiques RLS Supabase » : sa protection repose sur les services serveur, les requêtes limitées à l’entreprise, les contraintes SQL et les tests d’isolation.

Une cible PostgreSQL peut être envisagée après stabilisation du métier et mesure de la charge. Elle demandera une migration contrôlée, des clés composées cohérentes, des politiques RLS, des transactions et une stratégie de retour arrière. Ajouter des tables Supabase en parallèle sans définir la source de vérité créerait deux versions divergentes de l’entreprise.

### Responsabilités des couches

| Couche | Responsabilité | À éviter |
|---|---|---|
| Interface | Sélection d’entreprise, recherche, formulaires, retours d’erreur, confirmation | Calculer seule les droits ou le solde officiel |
| Route API | Authentifier, valider la forme de la demande, appeler le service, répondre | Accepter un `userId` ou un rôle comme preuve d’identité |
| Service métier | Vérifier permissions, entreprise, état et invariants ; calculer | Réutiliser directement une mutation personnelle pour un objet entreprise |
| Stockage | Unicité, relations, version, cohérence atomique | Écrire un solde sans mouvement explicatif |
| Mio | Rechercher, expliquer et préparer dans le périmètre autorisé | Construire librement un SQL ou contourner une validation métier |
| Audit | Conserver auteur, entreprise, opération, cible et horodatage | Confondre journal métier, journal technique et copie intégrale de données sensibles |

## 5. Modèle relationnel

### Schéma logique phase 1

Ce schéma explique les relations, indépendamment des noms SQL définitifs. Le schéma exécutable et ses migrations restent la référence technique.

```mermaid
erDiagram
    USER ||--o{ COMPANY_MEMBER : appartient
    COMPANY ||--o{ COMPANY_MEMBER : autorise
    USER ||--o{ COMPANY : cree
    COMPANY ||--o{ COMPANY_INVITATION : invite
    COMPANY ||--o{ PRODUCT : possede
    COMPANY ||--o{ CONTACT : possede
    PRODUCT ||--o{ STOCK_MOVEMENT : trace
    COMPANY ||--o{ AUDIT_EVENT : journalise
    USER ||--o{ STOCK_MOVEMENT : effectue
    USER ||--o{ AUDIT_EVENT : declenche

    COMPANY {
        string id PK
        string name
        string owner_user_id FK
        string created_at
    }
    COMPANY_MEMBER {
        string company_id PK,FK
        string user_id PK,FK
        string role
    }
    COMPANY_INVITATION {
        string id PK
        string company_id FK
        string token_hash
        string role
        string expires_at
        string used_at
    }
    PRODUCT {
        string id PK
        string company_id FK
        string sku
        string name
        int purchase_price_cents
        int sale_price_cents
        int stock_quantity
        int stock_min
        int stock_max
        int version
    }
    CONTACT {
        string id PK
        string company_id FK
        string type
        string name
    }
    STOCK_MOVEMENT {
        string id PK
        string company_id FK
        string product_id FK
        string actor_user_id FK
        int quantity_delta
        int quantity_after
        string reason
        string operation_id
        string created_at
    }
    AUDIT_EVENT {
        string id PK
        string company_id FK
        string actor_user_id FK
        string action
        string target_id
        string created_at
    }
```

`USER` représente ici l’identité existante, pas nécessairement une nouvelle table Auth dans D1. Les relations vers `USER` du dessin sont logiques : elles ne signifient pas qu’une clé étrangère D1 référence Supabase Auth. Son identifiant doit rester celui de la session normalisée. Une future migration d’identité devra transférer explicitement les appartenances et leur traçabilité.

### Correspondance avec la migration de phase 1

| Entité du dessin | Table SQL | Particularité |
|---|---|---|
| Entreprise | `business_companies` | `owner_id`, nom normalisé, fuseau, devise EUR et version |
| Appartenance | `business_members` | Clé `(company_id, user_id)`, rôle, nom affiché, version |
| Invitation | `business_invitations` | Empreinte `token_hash` unique, expiration, révocation, utilisateur consommateur |
| Produit | `business_products` | SKU unique par entreprise, `cost_cents`, `sale_cents`, quantité, seuils et version |
| Contact | `business_contacts` | Type client/fournisseur ; unicité `(company_id, kind, name_key)` |
| Mouvement | `business_stock_movements` | Delta, solde résultant, auteur, copie SKU/nom et clé d’opération unique par entreprise |
| Audit | `business_audit` | Acteur, action, type/cible, détail et date |
| Reprise opérationnelle | `business_recoveries` | Clé de requête par utilisateur, empreinte du contenu, entreprise créée ; empêche la duplication d’une restauration rejouée |
| Transmission | `business_ownership_transfers` | Dirigeant et destinataire, versions attendues, état, expiration, résolution ; une demande en attente par entreprise |

Les liens société sont des clés étrangères D1. Le lien d’un mouvement vers un produit est une clé de produit simple ; l’égalité de leur entreprise est également imposée par la sélection serveur. Une évolution de schéma pourra renforcer cet invariant par une clé composée. Les contraintes de base ne remplacent pas le contrôle d’accès.

### Contraintes à préserver

- Une référence SKU normalisée est unique **dans une entreprise**, et peut exister dans deux entreprises différentes.
- Les prix sont des entiers en centimes. Les calculs monétaires ne doivent pas dépendre d’arrondis flottants dans l’interface.
- Les quantités phase 1 sont entières ; les unités fractionnaires nécessiteront un modèle d’unités et de précision explicite.
- `stock_min` et `stock_max` sont non négatifs et `stock_max >= stock_min`.
- Le solde de stock ne devient jamais négatif dans cette tranche.
- Le produit lié à un mouvement appartient obligatoirement à la même entreprise.
- Toute écriture dépend d’une permission serveur et, lorsque nécessaire, d’une version attendue.
- Une invitation ne contient pas un rôle propriétaire attribuable librement.
- Une même opération rejouée ne crée pas deux mouvements. La clé d’idempotence est limitée à l’entreprise ; sa réutilisation avec un contenu différent doit être refusée.

### Extension cible, à ne pas confondre avec les tables de phase 1

```mermaid
erDiagram
    COMPANY ||--o{ ESTABLISHMENT : regroupe
    ESTABLISHMENT ||--o{ WAREHOUSE : contient
    WAREHOUSE ||--o{ LOCATION : contient
    PRODUCT ||--o{ PRODUCT_VARIANT : decline
    PRODUCT_VARIANT ||--o{ STOCK_BALANCE : situe
    LOCATION ||--o{ STOCK_BALANCE : situe
    CONTACT ||--o{ SALES_ORDER : client
    SALES_ORDER ||--o{ SALES_ORDER_LINE : contient
    SALES_ORDER_LINE ||--o{ STOCK_RESERVATION : reserve
    CONTACT ||--o{ PURCHASE_ORDER : fournisseur
    PURCHASE_ORDER ||--o{ PURCHASE_ORDER_LINE : contient
    PURCHASE_ORDER ||--o{ GOODS_RECEIPT : recoit
    GOODS_RECEIPT ||--o{ STOCK_MOVEMENT : genere
    SALES_ORDER ||--o{ DELIVERY : livre
    DELIVERY ||--o{ STOCK_MOVEMENT : sort
    SALES_ORDER ||--o{ INVOICE : facture
    PURCHASE_ORDER ||--o{ SUPPLIER_INVOICE : rapproche
    INVOICE ||--o{ PAYMENT_ALLOCATION : recoit
    PAYMENT ||--o{ PAYMENT_ALLOCATION : affecte
    JOURNAL ||--o{ JOURNAL_ENTRY : contient
    JOURNAL_ENTRY ||--o{ JOURNAL_LINE : equilibre
    PROJECT ||--o{ PROJECT_TASK : organise
    PROJECT_TASK ||--o{ TIME_ENTRY : mesure
    WORKFLOW ||--o{ WORKFLOW_RUN : execute
    WORKFLOW_RUN ||--o{ APPROVAL : demande
```

Ces entités devront porter l’entreprise, une identité stable et les contraintes de cohérence correspondantes. Une facture validée, un paiement constaté et une écriture comptable ne doivent pas être de simples champs de texte modifiables sur une fiche produit.

## 6. Identité, entreprises et permissions

### Principes de sécurité

1. L’utilisateur conserve son compte Tymio existant.
2. Chaque lecture ou mutation Business exige une appartenance active à l’entreprise demandée.
3. Le rôle est relu côté serveur, y compris après un changement de société ou de permission.
4. Les formulaires peuvent masquer une action, mais le serveur la refuse aussi lorsqu’elle est interdite.
5. Un identifiant de produit, contact ou membre appartenant à une autre entreprise ne permet jamais de contourner le filtre.
6. Le changement d’entreprise vide les sélections et données affichées de l’entreprise précédente ; une réponse réseau tardive ne doit pas les réintroduire.
7. Le propriétaire ne change jamais par une invitation ou un simple changement de rôle. Le parcours de transmission dédié exige une demande du dirigeant puis l’acceptation du membre destinataire.

### Rôles phase 1

Cette matrice reprend `permissionsFor()` dans `lib/business-domain.ts`. Elle ne constitue pas une promesse de permissions personnalisables.

| Action | Dirigeant `owner` | Responsable `manager` | Commercial `sales` | Comptable `accountant` | Collaborateur `employee` |
|---|---|---|---|---|---|
| Lire le catalogue, les quantités et les mouvements | Oui | Oui | Oui | Oui | Oui |
| Voir les prix d’achat et la valeur indicative du stock | Oui | Oui | Non | Oui | Non |
| Créer/modifier/archiver les produits | Oui | Oui | Non | Non | Non |
| Enregistrer un mouvement de stock | Oui | Oui | Non | Non | Non |
| Lire les clients | Oui | Oui | Oui | Oui | Non |
| Modifier les clients | Oui | Oui | Oui | Non | Non |
| Lire les fournisseurs | Oui | Oui | Non | Oui | Non |
| Modifier les fournisseurs | Oui | Oui | Non | Non | Non |
| Inviter, révoquer, modifier les rôles | Oui | Non | Non | Non | Non |
| Modifier les préférences de l’entreprise | Oui | Non | Non | Non | Non |
| Consulter l’audit | Oui | Oui | Non | Non | Non |
| Importer le catalogue/les contacts | Oui | Oui | Non | Non | Non |
| Exporter les données autorisées | Oui | Oui | Non | Oui | Non |
| Télécharger un instantané de reprise complet de l’entreprise | Oui | Non | Non | Non | Non |
| Proposer une transmission de propriété | Oui | Non | Non | Non | Non |

Le comptable exporte les informations auxquelles il a accès ; le journal d’audit reste exclu de son export. Le nom de ce rôle ne crée pas un module de comptabilité. Le commercial ne peut pas transformer un fournisseur connu en client pour contourner ses droits.

Les permissions restent centralisées. Le serveur filtre les champs sensibles, notamment les prix d’achat, avant de transmettre l’état au navigateur ou à Mio. Le rôle propriétaire n’est attribuable ni par invitation ni par la commande ordinaire de changement de rôle.

### Invitations

Le dirigeant crée une invitation valable sept jours. Le serveur conserve une empreinte SHA-256 du secret, son entreprise et le rôle prévu. L’acceptation exige une session ; l’insertion du membre et la consommation de l’invitation partagent un lot atomique. Une invitation expirée, révoquée ou déjà utilisée ne permet pas à un autre compte de rejoindre l’entreprise. Le même utilisateur déjà accepté peut recevoir une confirmation idempotente tant qu’il est toujours membre.

Le lien ou code n’est pas un accès permanent. Son possesseur ne choisit ni l’entreprise ni un rôle plus élevé que celui fixé. La création d’un lien ne signifie pas qu’un e-mail a été envoyé ; aucun connecteur d’envoi n’est présumé activé.

### Suppression du compte et départ d’un membre

La garde `lib/business-account.ts`, appelée par la suppression du compte, refuse cette suppression si l’utilisateur possède encore une entreprise Business. Il doit transmettre chacune de ses entreprises et attendre l’acceptation avant de supprimer son compte. La clôture définitive reste à construire : un dirigeant seul ne peut pas contourner la garde en supprimant son compte. Celle-ci est revérifiée après le marqueur de suppression pour couvrir une création d’entreprise concurrente.

Pour un compte non propriétaire supprimé, le code retire les appartenances et remplace les identifiants/noms d’acteur des mouvements et de l’audit par un identifiant d’ancien membre. Les références d’invitation sont également traitées. Les opérations partagées demeurent dans l’entreprise. Ce mécanisme n’est pas une anonymisation garantie de tout texte libre : un nom saisi dans un motif ou une note peut encore être présent. Les règles de conservation, demandes d’effacement et responsabilités restent à définir ; aucune conformité RGPD certifiée n’est revendiquée.

Les demandes de transmission en attente impliquant un compte supprimé sont invalidées, leurs identifiants et noms sont pseudonymisés, et les métadonnées de ses restaurations sont retirées. Le retrait d’un membre invalide aussi définitivement toute transmission qui le vise, même s’il rejoint ensuite l’entreprise avec les mêmes version et horodatage.

### Transmission de propriété — ajout du 2 novembre

Dans les paramètres Business, le dirigeant sélectionne un membre existant. La demande expire après 48 heures ; elle est visible uniquement par le dirigeant et son destinataire. Le dirigeant peut l’annuler, le destinataire peut l’accepter ou la refuser. Les autres membres ne peuvent pas accepter à sa place.

L’acceptation vérifie de nouveau les appartenances, les versions et l’absence de suppression de compte. Un seul lot D1 transfère la propriété, attribue le rôle `owner` au destinataire, rétrograde l’ancien dirigeant en `manager`, révoque les anciennes invitations en attente et écrit l’audit. Les appels répétés ne doublent pas les effets ; une erreur annule le lot. Ce parcours transmet l’administration des données Business, sans créer ni transférer un abonnement Stripe.

### Bornes de la phase pilote

| Limite observée | Valeur |
|---|---|
| Entreprises dont un compte peut être membre | 20 |
| Produits par entreprise, archives comprises | 1 000 |
| Contacts par entreprise, archives comprises | 1 000 |
| Membres par entreprise, dirigeant compris | 200 |
| Invitations actives non consommées par entreprise | 100 |
| Lignes d’un import | 100 |
| Quantité d’un produit et seuils min/max | Entiers entre 0 et 1 000 000 |
| Prix unitaire d’achat ou de vente | Entier entre 0 et 100 000 000 centimes |
| Taux de TVA renseigné | Entier de 0 à 10 000 points de base, soit 0 à 100 % ; aucune validation fiscale automatique |
| Devise | EUR |

Ce sont des limites techniques, pas des quotas d’une nouvelle offre payante. Les unités fractionnaires, monnaies supplémentaires et relèvement des volumes demandent une évolution contrôlée.

## 7. Règles de stock et cohérence

### Le mouvement est l’explication du solde

Une entrée, une sortie ou un ajustement produit une opération identifiée : produit, quantité, motif, auteur, heure et quantité résultante. Le stock affiché est un état contrôlé, relié à ce journal. Il ne doit pas pouvoir être changé en modifiant un champ produit ordinaire sans trace.

### Écriture concurrente et reprise

Exemple : deux personnes voient cinq unités et essaient chacune d’en retirer quatre. Une seule sortie peut réussir ; la seconde reçoit un conflit ou un refus de stock insuffisant. Le stock ne doit devenir ni −3 ni 1 avec deux sorties enregistrées.

Le service utilise une version attendue, une opération atomique et une clé d’idempotence. Le solde et le mouvement doivent réussir ensemble, ou rester inchangés ensemble. Un utilisateur peut renvoyer une demande après une perte de réseau sans doubler son effet.

Les mouvements validés ne se corrigent pas par réécriture silencieuse de l’historique : une correction crée un nouveau mouvement explicable. L’archivage exige un stock nul et conserve les mouvements. Le code d’idempotence compare le produit, le delta, le motif et l’auteur : réutiliser la même clé pour une autre opération est refusé.

### Réapprovisionnement initial

Le premier moteur est déterministe :

```text
Si le produit est actif et quantité enregistrée <= stock minimum :
    besoin proposé = max(0, stock maximum − quantité disponible)
Sinon :
    aucune proposition de remise au maximum
```

Cette proposition n’est ni une commande ni une prévision de vente. Elle ne tient pas encore compte des réservations, des commandes ouvertes, des conditionnements, des délais, du budget ou de la saisonnalité, puisque les modules correspondants ne sont pas encore livrés. Les futurs calculs devront déduire les réceptions déjà attendues pour éviter le surachat.

## 8. Tableau de bord et Mio

### Indicateurs autorisés par les données de phase 1

- Nombre de produits et de contacts présents dans l’entreprise.
- Quantités réellement enregistrées et derniers mouvements.
- Produits à stock nul, au seuil minimum ou en dessous.
- Besoins min/max calculés et expliqués.
- Valeur indicative du stock si elle est calculée à partir des quantités et du prix d’achat renseigné, avec ce mode de calcul indiqué.

**Une valeur indicative de stock au prix de catalogue n’est pas une valorisation comptable certifiée.** Elle n’intègre pas à elle seule le coût moyen pondéré, les lots, les frais d’acquisition ou une dépréciation.

L’agrégation des quantités × prix d’achat utilise des entiers `BigInt` avant conversion. Si le total dépasse la précision sûre d’un nombre JavaScript, le montant est indisponible avec une explication ; il n’est ni arrondi silencieusement ni remplacé par zéro. Il reste également indisponible pour un rôle sans accès aux coûts.

Chiffre d’affaires, marge réalisée, trésorerie, impayés et prévisions financières attendent leurs sources métier. Ils doivent être absents de la phase 1 ou explicitement marqués non disponibles, jamais remplacés par des courbes ou montants fictifs.

### Mio Business phase 1

Mio consulte les données Business autorisées et répond avec des faits traçables, l’entreprise source et une date de calcul. Une règle min/max peut justifier une recommandation : « Stock 3, minimum 5, maximum 12 : besoin proposé de 9 unités. » L’application indique que le résultat provient de ces règles. La compréhension de cette phase utilise des intentions déterministes ; elle n’est pas une promesse de compréhension libre de toute demande ni un modèle prédictif.

Le contexte de l’entreprise et les permissions doivent être appliqués dans l’outil serveur, avant toute réponse. Un modèle de langage ne reçoit pas un accès transversal aux entreprises. Aucune commande d’achat, sortie de stock, communication commerciale, écriture comptable ou opération bancaire n’est déclenchée par cette première lecture assistée.

### Cible ultérieure des agents

| Agent cible | Sources nécessaires | Action future contrôlée |
|---|---|---|
| Mio Stock | Produits, stocks, réservations, mouvements | Proposer un inventaire ou un transfert |
| Mio Achat | Besoins, fournisseurs, délais, prix, commandes ouvertes | Préparer un bon de commande à valider |
| Mio Finance | Factures, paiements, écritures, budgets | Expliquer un écart et proposer un rapprochement |
| Mio Sales | Clients, opportunités, devis, commandes | Préparer une relance ou un devis |
| Mio RH | Membres, disponibilités, absences, habilitations | Proposer un planning sous contrôle humain |
| Mio Analytics | Agrégats sourcés, qualité et historique suffisants | Produire une projection avec hypothèses et confiance |

Les modes Conseil, Assisté et Automatique encadré sont une cible. Une exécution automatique exige au minimum une permission explicite, une limite, une règle d’approbation, une clé d’idempotence, un journal et une reprise après panne.

## 9. Carte des modules et interactions

```mermaid
flowchart LR
    CORE[Entreprises, membres, permissions, audit] --> STOCK[Catalogue et stock — phase 1]
    CORE --> CONTACT[Clients et fournisseurs — phase 1]
    STOCK --> MINMAX[Règles min/max — phase 1]
    STOCK --> DASH[Tableau de bord réel — phase 1]
    CONTACT --> DASH
    MINMAX --> MIO[Mio en lecture — phase 1]
    CONTACT -. cible .-> SALES[CRM, devis et ventes]
    CONTACT -. cible .-> BUY[Achats et réceptions]
    SALES -. réserve .-> STOCK
    BUY -. réception réelle .-> STOCK
    SALES -. cible .-> LOG[Livraisons et retours]
    SALES -. cible .-> FIN[Factures, paiements et finance]
    BUY -. cible .-> FIN
    CORE -. cible .-> RH[Collaborateurs et planning]
    CORE -. cible .-> PROJECT[Projets et interventions]
    RH -. lien autorisé .-> CAL[Calendrier existant]
    PROJECT -. lien autorisé .-> CAL
    FIN -. chiffres validés .-> DASH
```

### Contrats futurs à préparer

- Une réception modifie le stock uniquement à la réception réelle, pas à l’émission d’un bon de commande.
- Une commande peut réserver une quantité ; la quantité physique et la quantité disponible doivent être distinguées.
- Une livraison partielle porte ses propres lignes et quantités ; elle ne doit pas solder silencieusement toute la commande.
- Une facture se relie à sa commande/livraison et à ses avoirs ; son numéro, ses totaux et son état suivent des règles dédiées.
- Une opération bancaire constatée et un paiement déclaré sont deux informations distinctes à rapprocher.
- Un événement intermodule possède un identifiant stable et un consommateur idempotent ; une interruption ne doit pas produire deux factures ou deux mouvements.
- Les e-mails et documents personnels ne deviennent pas des documents de l’entreprise par simple proximité dans l’interface.

## 10. Réutilisation des composants

| Référence existante | Usage possible | Adaptation indispensable |
|---|---|---|
| `components/ui/*` | Dialogues, champs, boutons, menus, tableau et navigation | États vides, conflits et permissions Business |
| `components/appearance.tsx`, thèmes CSS | Clair/sombre et couleurs Tymio | Styles Business isolés pour ne pas modifier le calendrier |
| `lib/tempo-server.ts` | Identité, garde API, erreurs normalisées | Vérification d’entreprise et permissions supplémentaires |
| `db/schema.ts`, `drizzle/` | Migrations D1 existantes | Ajouter des tables Business ; ne pas détourner celles des calendriers |
| `components/mio-avatar.tsx`, éléments Mio | Présence visuelle et états de l’assistant | Contexte et outils Business clairement distincts |
| `components/calendar-view.tsx` | Futurs plannings | Filtrage et lien métier contrôlés ; aucun accès implicite aux agendas privés |
| `lib/notification-server.ts`, jobs | Futures alertes Business | Destinataires, événement métier, consentement et déduplication |
| `lib/billing-server.ts` | Principes de webhook et de droits vérifiés | Modèle de licences entreprise et packs à développer |
| Tests `node:test`, esbuild, SQLite | Tests de services et routes | Fixtures de plusieurs entreprises, rôles et opérations concurrentes |

Le découpage doit rester lisible : routes Business, composants Business, règles et services Business. Éviter d’ajouter les stocks, les contacts et les factures dans le composant `components/tempo.tsx`, déjà responsable de l’espace personnel.

## 11. Import, export et audit

### Import JSON phase 1

L’import ajoute au plus 100 fiches de catalogue ou de contacts et ne met pas à jour les fiches existantes. La route limite la requête à 512 000 octets pendant la lecture, même sans en-tête `Content-Length`. Les schémas stricts sont validés côté serveur. Les objets prennent l’entreprise active après contrôle de permission ; aucun identifiant d’entreprise, propriétaire, rôle ou auteur importé ne constitue une autorisation.

L’import de catalogue ne contient **ni quantité de stock ni mouvements**. Chaque produit commence avec un stock nul ; le stock initial est saisi ensuite par un mouvement justifié. Les champs supplémentaires, prix non entiers, seuils incohérents et références dupliquées produisent une erreur. Un doublon avec une fiche existante ne remplace pas cette fiche.

Le code groupe le journal d’import et toutes les insertions dans un lot D1 atomique : tout réussit ou aucune fiche n’est ajoutée. Le rollback sur doublon et la limite totale doivent être prouvés par les tests. Les tableaux `catalogue` et `contactDirectory` de l’export servent de sources au réimport ; le JSON d’export complet contient d’autres informations et n’est pas à soumettre comme une liste de fiches.

L’import n’est pas un outil de restauration intégrale : il ne doit pas réinjecter arbitrairement les invitations, les identités, les droits ou les journaux d’audit d’une autre base.

### Export JSON phase 1

L’export porte uniquement sur l’entreprise autorisée et les champs autorisés au rôle. Il contient un format/version et une date de génération. Il n’expose aucun jeton d’invitation, secret, session ou donnée personnelle extérieure à l’entreprise.

L’état affiché contient les 100 derniers mouvements et événements d’audit autorisés. L’export utilise la même lecture D1 en un lot avec l’historique étendu, jusqu’à 10 000 mouvements et 10 000 événements d’audit autorisés ; au-delà, il échoue explicitement avec une réponse 413 au lieu de tronquer silencieusement. Cette limite et le périmètre exporté ne constituent pas un mécanisme de sauvegarde exhaustive de Tymio. Une future sauvegarde complète devra aussi traiter les fichiers, les identités, les relations, la pagination et le contrôle d’intégrité.

### Instantané de reprise — ajout du 2 novembre

Un téléchargement distinct, réservé au dirigeant, produit un JSON `tymio-business-recovery` version 1. Il contient le nom, le fuseau et la devise de l’entreprise, les produits avec leurs prix, seuils, quantités et états archivés, ainsi que les contacts avec leur état archivé. La lecture des droits et des données est cohérente dans un même lot D1. Limites : 1 000 produits, 1 000 contacts et 7 500 000 octets pour le fichier ; un dépassement échoue explicitement sans tronquer les données.

L’utilisateur importe ce fichier depuis l’accueil Business ou les paramètres d’une entreprise dont il est dirigeant. L’interface affiche la date, les nombres de fiches et le nom de la nouvelle entreprise avant confirmation. La restauration crée toujours une **nouvelle entreprise**, avec de nouveaux identifiants et le compte courant comme dirigeant ; elle ne remplace pas la société source. Les quantités positives deviennent des mouvements de stock initial avec l’auteur et la date de restauration. Les références dupliquées, champs inattendus, seuils incohérents et stocks non nuls sur un produit archivé sont refusés.

Le serveur limite la requête à 8 000 000 octets, y compris sans en-tête de longueur. L’écriture des fiches, mouvements initiaux, audit et métadonnées de reprise est atomique. Une clé de requête liée à l’utilisateur et à l’empreinte du contenu empêche de créer deux entreprises lorsqu’une restauration est réessayée ; la limite de 20 entreprises par utilisateur reste applicable.

Cet instantané **n’est pas une sauvegarde complète après sinistre** : il ne restaure ni les anciens mouvements et journaux d’audit, ni les membres et invitations, ni les calendriers personnels, fichiers R2, identités Auth ou abonnements. Conserver l’export historique séparé si nécessaire. La sauvegarde intégrale D1/R2/Auth, sa rétention, son chiffrement, sa restauration de production et ses objectifs de délai/perte de données restent à définir et à tester.

### Audit

Les opérations métier importantes identifient l’entreprise, l’auteur issu de la session, l’action, l’objet et le moment. Le journal des mouvements demeure la preuve détaillée des entrées et sorties ; le journal d’audit permet de comprendre les changements administratifs et de catalogue.

L’audit phase 1 apporte de la traçabilité opérationnelle. Il ne constitue pas une certification de non-altération, un archivage légal ou un journal comptable. Les durées de conservation et droits d’export devront être définis avant la commercialisation.

## 12. Expérience utilisateur

### Navigation de la première tranche

Le nouvel espace doit montrer l’entreprise active et offrir un retour explicite à l’espace personnel. Le menu expose uniquement les modules utilisables : tableau de bord, produits/stock, contacts, équipe et aides Mio disponibles. Les modules Finance, Paie, Logistique ou Facturation ne sont pas des boutons vides déguisés en fonctions actives.

### Parcours prioritaires

1. **Premier accès :** expliquer l’espace Business, créer une entreprise ou accepter une invitation.
2. **Changement d’entreprise :** réinitialiser les formulaires et sélections, afficher le nouvel espace et son rôle.
3. **Premier produit :** SKU, nom, prix et seuils ; indiquer les unités entières de la phase 1.
4. **Mouvement :** montrer le stock actuel, la quantité, le motif et le résultat attendu avant validation.
5. **Conflit :** conserver la saisie lorsque possible, expliquer que le stock a changé et demander une nouvelle vérification.
6. **Contact :** distinguer client et fournisseur, sans promettre devis ou commandes.
7. **Inviter :** choisir un rôle autorisé, obtenir un lien/code et expliquer sa portée.
8. **Mio :** afficher les sources et limites de l’analyse ; proposer l’ouverture de la fiche pertinente.

Les animations indiquent une transition ou un enregistrement. Elles restent discrètes, compatibles avec la réduction des animations, et ne retardent pas l’accès aux contrôles. Sur mobile, les actions de stock et les informations essentielles doivent rester accessibles sans dépendre du survol.

## 13. Backlog priorisé et critères d’acceptation

**P0 :** bloque une livraison utilisable ou sûre. **P1 :** complète l’ERP commercial après les fondations. **P2 :** améliore l’exploitation et l’intelligence après disponibilité des données nécessaires.

| ID | Priorité | Travail | Critères d’acceptation observables |
|---|---|---|---|
| B01 | P0 | Espace Business séparé | `/business` accessible avec le compte existant ; retour personnel ; aucune régression des agendas |
| B02 | P0 | Entreprises et sélection | Un utilisateur crée/sélectionne deux entreprises ; produit/contact/membre de A absent de B ; accès hors appartenance refusé |
| B03 | P0 | Permissions centralisées | Chaque rôle est testé pour chaque famille d’action ; le serveur refuse une requête fabriquée ; propriétaire protégé |
| B04 | P0 | Invitations | Secret non stocké en clair ; expiration/révocation ; acceptation atomique à usage unique ; aucun rôle supérieur injecté |
| B05 | P0 | Catalogue | SKU unique par entreprise ; prix en centimes ; champs et seuils validés ; doublon simultané refusé |
| B06 | P0 | Stock et journal | Entrée/sortie cohérentes ; motif et auteur ; stock jamais négatif ; refus cross-entreprise ; deux sorties concurrentes ne dépassent pas le stock |
| B07 | P0 | Idempotence et versions | Rejouer une demande ne double pas son effet ; même clé avec autre contenu refusée ; conflit de version visible |
| B08 | P0 | Contacts | Client/fournisseur conservé dans la bonne société ; validation ; permissions de consultation et écriture |
| B09 | P0 | Tableau de bord réel | Chaque nombre retrouve ses lignes sources ; états vides honnêtes ; aucun CA ou résultat financier inventé |
| B10 | P0 | Mio lecture et min/max | Produit au minimum ou en dessous détecté ; archives exclues ; calcul reproductible ; aucune donnée d’une autre société ; aucune mutation cachée |
| B11 | P0 | Import/export | Volume borné, format validé, doublons traités, droits conservés ; pas de secret exporté ; comportement d’échec documenté |
| B12 | P0 | Audit | Changements sensibles associés à acteur/entreprise/cible ; impossibilité de forger l’auteur depuis le navigateur |
| B13 | P0 | Recette et exploitation pilote | Tests métier/permissions/concurrence + vérification navigateur ; erreurs non silencieuses ; procédure de sauvegarde avant bascule |
| B14 | P1 | Achats et réceptions | Bon de commande validé ; réception partielle ; mouvement une seule fois ; rapprochement quantités/prix traçable |
| B15 | P1 | Devis, commandes et réservations | Transition contrôlée des états ; réservation sans stock physique fictif ; annulation libère la réservation |
| B16 | P1 | Factures et avoirs | Numérotation, calculs et états testés ; règles légales validées pour le périmètre retenu avant promesse de conformité |
| B17 | P1 | Multi-entrepôts | Quantités par emplacement ; transfert atomique avec source/destination ; total conservé |
| B18 | P1 | Packs et licences Business | Offres définies ; quotas mesurables ; contrôle par entreprise/licence ; Checkout et webhook collectif réellement testés |
| B19 | P1 | Workflows assistés | Déclencheur, condition, proposition et approbation ; relance sans doublon ; historique de décision |
| B20 | P2 | Finance et rapprochement | Sources identifiées ; paiements constatés distingués des prévisions ; droits dédiés ; validation comptable |
| B21 | P2 | Collaborateurs et projets | Données privées/RH séparées ; plannings autorisés ; charge/temps calculés ; aucun accès employeur implicite au personnel |
| B22 | P2 | Supervision et charge | Mesures latence/erreurs/volumes ; tests sur volumes représentatifs ; reprise et restauration prouvées |
| B23 | P2 | Prévisions | Historique suffisant ; baseline déterministe ; comparaison hors échantillon ; confiance, hypothèses et source affichées |
| B24 | P2 | Connecteurs avancés | Consentement, périmètre minimal, reprise, révocation, traçabilité ; pas de données envoyées sans autorisation |
| B25 | P0 | Cycle de vie du compte | Suppression refusée pour un dirigeant ; création concurrente ne laisse pas d’entreprise orpheline ; appartenance non propriétaire retirée ; historique partagé préservé avec acteur pseudonymisé |
| B26 | P0 | Reprise opérationnelle | Instantané réservé au dirigeant ; restauration dans une copie avec quantités conservées ; validation stricte, rollback et réessais sans doublon ; sauvegarde intégrale distincte |
| B27 | P0 | Transmission de propriété | Demande de 48 h, acceptation du seul destinataire, annulation/refus, changement atomique et audité ; retrait du destinataire invalide la demande |

Les lignes de backlog ne sont pas des déclarations d’achèvement. Leur validation demande une preuve attachée à la livraison concernée.

## 14. Plan par phases

### Phase 1 — Fondations utilisables

Entreprises, membres, rôles, catalogue, stock simple, contacts, audit, import/export, dashboard et premières consultations Mio. Objectif de sortie : une petite équipe peut gérer un stock de base avec données isolées et mouvements vérifiables, sans fichier fictif ni action vide.

### Phase 2 — ERP commercial

Achats, devis, commandes, réceptions, réservations, facturation, multi-entrepôts et premières approbations. Les cycles doivent d’abord fonctionner manuellement ; Mio prépare ensuite les mêmes opérations par les mêmes services. La facture et le paiement ne doivent pas être construits comme extensions informelles du stock.

### Phase 3 — Finance et organisation

Trésorerie, rapprochement bancaire, comptabilité validée, collaborateurs, projets, interventions et logistique. Le périmètre comptable et les partenaires doivent être validés avant construction approfondie. La paie complète n’est pas un prérequis : une intégration partenaire peut être retenue.

### Phase 4 — Intelligence avancée

Prévisions mesurées, optimisation des stocks, agents spécialisés et workflows intermodules. Les recommandations intègrent l’historique réel, les commandes ouvertes, les contraintes et les autorisations. Le fonctionnement doit rester explicable lorsque le modèle est indisponible ou peu fiable.

### Phase 5 — ERP étendu

Fabrication, nomenclatures, maintenance, point de vente, e-commerce, portails clients/fournisseurs, consolidation et modules sectoriels. Chaque extension part d’un besoin client et d’un contrat de données défini ; elle ne doit pas déstabiliser les opérations validées des phases précédentes.

## 15. Recette et limites de publication

La [recette du 28 octobre](RECETTE-PHASE-1.md) est conservée comme historique. Le [rapport du 2 novembre](RECETTE-CONTINUITE-2026-11-02.md) documente la continuité Business : 118 tests automatisés, API calendrier et groupes locales, ainsi qu’un parcours navigateur de téléchargement et de restauration avec stock et contact conservés. La publication de cette dernière tranche doit être confirmée séparément ; ces résultats locaux ne valident pas les fournisseurs externes.

### Tests nécessaires à la phase 1

| Niveau | Scénarios indispensables |
|---|---|
| Fonctions métier | SKU normalisé, prix entiers, bornes, seuil exact `<=`, archives exclues, calcul min/max, clés d’opération, dépassement de précision du total monétaire |
| Base de données | Contraintes d’unicité, cohérence solde/mouvement, rollback, conflits concurrents |
| Autorisations | Tous les rôles ; non-membre ; autre société ; membre révoqué ; propriétaire protégé hors transmission dédiée ; commercial incapable de modifier un fournisseur même via un ID connu ou un changement de type ; prix d’achat absents des réponses interdites |
| Invitations | Jeton absent/invalide, expiré, révoqué, consommé ; deux acceptations simultanées |
| Import/export | Fichier trop grand sans `Content-Length`, JSON invalide, doublon interne/existant, rollback intégral, prix/quantité injectés, identifiants d’une autre société, export au-delà de 10 000 lignes refusé, export comptable sans audit |
| Mio | Chiffres issus de la base, filtres de rôle, absence de données suffisantes, aucune action sensible exécutée |
| Interface | Création entreprise/produit/contact ; mouvement ; conflit ; changement rapide de société ; mobile et clavier |
| Non-régression | Calendrier, tâches, documents, abonnement individuel, visite guidée et navigation personnelle |
| Exploitation | Migration sur base locale représentative, sauvegarde, restauration et vérification des nombres après import |
| Suppression de compte | Dirigeant bloqué ; course avec création d’entreprise ; membre supprimé sans supprimer les données de ses collègues ; absence de réattribution des anciennes opérations |

### Scénarios de concurrence à démontrer

- Deux retraits de quatre unités partant d’un stock de cinq : un seul retrait, un seul mouvement et un audit correspondant.
- Deux requêtes de mouvement avec la même clé et le même contenu : un effet unique ; même clé avec un autre produit, delta, motif ou auteur : refus.
- Retrait d’un membre ou changement de rôle entre le premier contrôle et l’écriture : la condition de permission dans l’écriture empêche l’opération devenue interdite.
- Deux comptes acceptant simultanément la même invitation : un seul devient membre par cette invitation.
- Import avec une première fiche valide puis un doublon : ni la fiche précédente ni le journal de succès ne subsistent.
- Création d’une société pendant une suppression de compte : la garde et le marqueur de suppression ne permettent pas de laisser une société sans propriétaire accessible.

Les tests simulés de Stripe, Gmail, Outlook ou OpenAI restent distincts des essais avec leurs services réels. Une compilation réussie ne remplace pas un parcours métier de bout en bout.

### Conditions avant ouverture commerciale Business

- Données et droits vérifiés avec plusieurs entreprises et de vrais comptes consentants.
- Sauvegarde et restauration réellement testées ; scénario de révocation d’un salarié validé.
- Fonctionnalités commercialisées alignées sur les fonctionnalités disponibles, avec limites d’usage lisibles.
- Facturation Business et licences testées avant de proposer un achat Business.
- Services de compte et récupération d’accès opérationnels ; options de sécurité adaptées au périmètre.
- Traitements de données, conservation, support et responsabilités précisés ; conformité juridique évaluée pour les modules concernés.
- Aucun changement d’audience de l’hébergement utilisé comme raccourci pour rendre une intégration joignable.

## 16. Décisions à prendre avant les phases suivantes

1. **Premier métier cible :** commerce de produits, entreprise de services ou autre secteur. Cette décision détermine les écrans et règles prioritaires de phase 2.
2. **Unités et variantes :** unités entières seulement au départ ; préciser ensuite poids, volume, conditionnement, lots et séries réellement nécessaires.
3. **Droits détaillés :** prix d’achat visibles par quels rôles, import/export autorisés à qui, délégation du manager, conservation après départ.
4. **Stock :** choisir la stratégie de valorisation et de coût avant de promettre une marge réelle ou un inventaire comptable.
5. **Finance :** pays, devises, règles de taxes, besoin de comptabilité intégrée ou d’export vers un partenaire ; validation réglementaire avant conformité annoncée.
6. **Offres Business :** modules et sièges inclus, consommation IA, limites de stockage, support, coûts externes et politique de dépassement. Aucun prix définitif n’est inventé ici.
7. **Mio :** quelles opérations restent en conseil, lesquelles deviennent assistées, lesquelles peuvent être automatiques sous plafond et approbation.
8. **Exploitation :** volumes attendus, objectifs de disponibilité, restauration, support et surveillance. Ces objectifs guideront une éventuelle migration PostgreSQL ou un service de travaux séparé.

Le prochain jalon utile après les fondations est un **cycle commercial complet et limité**, testé du début à la fin : produit → fournisseur → commande d’achat validée → réception réelle → stock → commande client → livraison → facture validée. Construire ce cycle apporte davantage qu’une multiplication de rubriques sans logique métier.
