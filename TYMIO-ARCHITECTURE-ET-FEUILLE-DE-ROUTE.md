# Tymio — architecture, vision produit et feuille de route

> **Évolution du 28 octobre 2026 :** Tymio conserve cet espace personnel et accueille désormais les fondations de Tymio Business. Le [dossier Business](docs/business/TYMIO-BUSINESS.md) décrit cette extension, ses données séparées, ses permissions et ses prochaines phases. La [recette de phase 1](docs/business/RECETTE-PHASE-1.md) précise les vérifications et les limites. Les constats historiques ci-dessous restent datés de leur audit.
**Document de référence du projet · 25 octobre 2026**  
**Dossier du projet :** `/Users/augustin/Desktop/saas`  
**Code étudié :** version `b92ca0baef83804e6b71ab847e3e98fae67b7084`, publiée avant la rédaction de ce document.  
**Site pilote :** [ouvrir Tymio](https://tempo-calendrier-augustin.gcardon.chatgpt.site).

Ce document explique ce que Tymio doit devenir, comment l’application actuelle est construite et les changements nécessaires pour arriver à une exploitation commerciale fiable. Il peut servir de dossier de transmission à un développeur, de support de décision ou de contexte pour poursuivre le travail avec un assistant.

**Attention à la lecture de l’état du projet :** une fonction présente dans le code n’est pas forcément activée et validée avec son fournisseur réel. Ce document s’appuie sur le code, les essais déjà réalisés et les rapports du projet. Il ne constitue pas un nouvel audit en direct de tous les comptes Stripe, Supabase, Google, Microsoft et OpenAI.

Les anciennes mentions « Tempo », « pas d’offre gratuite » et certaines limites du premier README sont historiques. Les décisions actuelles sont celles expliquées ci-dessous. Les noms techniques `tempo-*` encore présents ne désignent pas une seconde application.

## Sommaire

1. [Le but de Tymio](#1-le-but-de-tymio)
2. [La version à atteindre](#2-la-version-à-atteindre)
3. [État réel et points bloquants](#3-état-réel-et-points-bloquants)
4. [Architecture générale](#4-architecture-générale)
5. [Organisation des fichiers](#5-organisation-des-fichiers)
6. [Pages et expérience utilisateur](#6-pages-et-expérience-utilisateur)
7. [Comptes, identité et autorisations](#7-comptes-identité-et-autorisations)
8. [Données et stockage](#8-données-et-stockage)
9. [Calendrier, tâches et groupes](#9-calendrier-tâches-et-groupes)
10. [Mio : conversation, actions et voix](#10-mio--conversation-actions-et-voix)
11. [E-mails, documents et famille](#11-e-mails-documents-et-famille)
12. [Rappels et notes après rendez-vous](#12-rappels-et-notes-après-rendez-vous)
13. [Offres, paiement et rentabilité](#13-offres-paiement-et-rentabilité)
14. [Visite guidée et première utilisation](#14-visite-guidée-et-première-utilisation)
15. [API et échanges entre les composants](#15-api-et-échanges-entre-les-composants)
16. [Infrastructure et configuration](#16-infrastructure-et-configuration)
17. [Sécurité et exploitation](#17-sécurité-et-exploitation)
18. [Ce qu’il faut changer en priorité](#18-ce-quil-faut-changer-en-priorité)
19. [Architecture cible pour les entreprises](#19-architecture-cible-pour-les-entreprises)
20. [Plan de réalisation et critères de fin](#20-plan-de-réalisation-et-critères-de-fin)
21. [Tests et publication](#21-tests-et-publication)
22. [Décisions à prendre et transmission](#22-décisions-à-prendre-et-transmission)

## 1. Le but de Tymio

Tymio est un espace d’organisation personnel, familial et professionnel. Il rassemble les rendez-vous, les tâches et les documents utiles, avec **Mio**, un assistant accessible à l’écrit et à la voix.

La promesse à tenir est simple : **l’utilisateur exprime ce qu’il veut organiser, Tymio l’aide à le faire correctement, et les informations utiles se retrouvent au bon endroit.**

### Les usages prioritaires

| Public | Problème à résoudre | Expérience attendue |
|---|---|---|
| Particulier | Rendez-vous, tâches et rappels dispersés | Une journée claire et des ajouts rapides |
| Famille | Informations d’école, activités et échéances oubliées | Des documents classés et des rappels proposés, sans divulgation automatique |
| Indépendant | Alternance entre rendez-vous clients, travail et vie personnelle | Des espaces lisibles et des notes privées après les rendez-vous |
| Petite entreprise | Organisation de plusieurs salariés | Calendriers partagés, rôles, licences et facturation collective |

### Le rôle de Mio

Mio doit comprendre une demande, demander les précisions nécessaires, proposer une action et la faire appliquer dans les limites des droits de l’utilisateur. La mascotte animée rend l’état de l’assistant compréhensible : repos, réaction, écoute, réflexion, réponse.

Exemples d’usage visés :

- « Ajoute un rendez-vous demain à 15 h pendant 45 minutes. »
- « Finalement, plutôt à 16 h. »
- « Trouve-moi un créneau de 30 minutes cette semaine. »
- « Retrouve le mail de l’école avec la date de la sortie. »
- « Propose-moi un rappel pour répondre à ce document. »
- Après un rendez-vous : « Je veux dicter les points à retenir. »

La différence commerciale doit être démontrée par ces parcours. Il faut éviter de promettre que Tymio est « meilleur que tous les calendriers » sans mesure comparative ou de présenter une automatisation comme disponible alors qu’elle n’existe qu’en maquette.

## 2. La version à atteindre

### Une première version commercialisable

Une personne doit pouvoir découvrir Tymio, créer son compte, confirmer son adresse, utiliser son calendrier gratuit, choisir une offre payante, commencer son essai, suivre la visite guidée et utiliser les fonctions réellement incluses. Elle doit ensuite retrouver ses données sur un autre appareil, annuler son abonnement et gérer son compte sans intervention manuelle du propriétaire.

Pour la voix et les documents, le parcours doit aussi rester compréhensible lorsque le microphone est refusé, qu’un service est indisponible ou qu’une connexion e-mail a expiré.

### Une version utilisable en entreprise

Le responsable doit pouvoir créer un espace d’entreprise, indiquer un effectif, voir un prix calculé par le serveur, souscrire, inviter les salariés et attribuer les licences. Le départ d’un salarié doit retirer son accès professionnel sans rendre ses données personnelles accessibles à l’employeur.

**Un groupe de calendrier n’est pas encore une organisation d’entreprise.** Le produit actuel possède le premier ; il reste à construire le second.

### Plateformes visées

L’architecture actuelle est une **application web installable, ou PWA**. La même application peut être utilisée dans un navigateur sur iPhone, Android, Mac et Windows, puis ajoutée à l’écran d’accueil lorsque le système le permet.

Il n’existe pas, dans ce dépôt, quatre applications natives distinctes prêtes pour l’App Store, Google Play, macOS et Windows. Une distribution native pourra être un chantier ultérieur. Le fonctionnement hors connexion est également limité : le service worker fournit une page de secours, pas une base complète consultable et modifiable hors réseau.

## 3. État réel et points bloquants

Les statuts suivants évitent de confondre développement et mise en service :

- **Présent et vérifié dans le périmètre indiqué** : code existant avec essais locaux ou visuels documentés.
- **Intégré, recette réelle restante** : le code est là mais la configuration ou le fonctionnement avec le fournisseur réel reste à prouver.
- **À développer** : il manque un comportement métier, pas seulement une clé de configuration.
- **Proposition** : direction recommandée, sans modification déjà appliquée au produit.

| Partie | État au moment de la rédaction | Limite à retenir |
|---|---|---|
| Vitrine, thème bleu, Mio, animations | Présents ; nombreux contrôles visuels effectués | La qualité visuelle ne valide pas les intégrations |
| Calendriers personnels et partagés | Présents et testés | Synchronisation par actualisation périodique, pas collaboration instantanée |
| Tâches, groupes, espace professionnel, liste du jour | Présents dans le code | Recette multiutilisateur réelle à compléter |
| Assistant simple | Présent et testé | Compréhension déterministe limitée à certaines formulations |
| Conversation IA et transcription serveur | Intégrées | Dernier rapport : crédits OpenAI insuffisants et activation hébergée restante |
| Gmail et Outlook | Connecteurs préparés | Identifiants, consentements et deux synchronisations réelles à valider |
| Documents famille/école | Classement et interface présents | Le tri initial repose principalement sur des règles ; erreurs possibles |
| Supabase | Auth, modèle SQL, RPC et contrôles préparés/testés dans certains scénarios | Bascule du pilote et migration des données non établies comme terminées |
| Stripe individuel | Checkout, portail, webhook et droits développés | Parcours réel d’essai, paiement, impayé et annulation à valider |
| Offre gratuite | Présente | Calendrier personnel et partagé ; fonctions avancées protégées |
| Différence Premium/Pro | Prix distincts | **Droits fonctionnels actuellement identiques : différence à implémenter** |
| Offre Entreprise | Calculateur et sauvegarde de configuration | **Pas de paiement collectif ni de licences** |
| Notifications serveur et notes privées | Implémentées | Envoi réel application fermée et dictée sur appareils à vérifier |
| Visite guidée | Publiée, progression persistante, contrôle ordinateur/mobile | Déclenchement après paiement vérifié avec des droits locaux simulés, pas un achat réel |
| Exploitation commerciale | En préparation | Accès du site encore privé lors de la dernière vérification |

**Les trois priorités de fond sont donc : activer et vérifier les services réels, rendre les offres cohérentes avec les droits, puis construire le véritable périmètre entreprise.**

## 4. Architecture générale

### Vue d’ensemble

```text
Navigateur / PWA : téléphone, tablette, ordinateur
    │
    ├── Vitrine : /decouvrir, offres, film, démonstration
    ├── Compte : connexion, profil, abonnement
    └── Espace privé : calendrier, Mio, groupes, documents, aides
                │ requêtes HTTPS
                ▼
       Routes serveur app/api/*
       Identité → droits → validation → logique métier
                │
       ┌────────┼─────────────────────────┐
       ▼        ▼                         ▼
  D1 / SQL   Supabase Postgres         R2 privé
  pilote +   données métier lorsque   pièces jointes
  services   le mode est activé        et fichiers
       │        │
       └────────┴──────────┐
                          ▼
              Services externes autorisés
              OpenAI · Stripe · Google · Microsoft
              E-mails transactionnels · Web Push

Planificateur serveur → /api/jobs/run
                     → rappels, e-mails, préparation du jour
```

### La pile technique

| Couche | Technologie présente | Rôle |
|---|---|---|
| Interface | React 19, TypeScript | Composants, formulaires, navigation et états |
| Structure de l’application | Conventions App Router de Next ; Vinext/Vite pour l’exécution et le build | Pages, rendu serveur et routes API |
| Composants UI | Radix/shadcn, composants locaux, Lucide | Dialogues, listes, menus, onglets et icônes |
| Styles | CSS, Tailwind et variables de thème | Identité bleue, clair/sombre, adaptation mobile |
| Hébergement | Sites et Worker Cloudflare | Publication du site et exécution du backend |
| Données SQL du pilote et services annexes | Cloudflare D1, Drizzle | Tables et migrations |
| Cible de données SaaS | Supabase Auth et PostgreSQL | Comptes et données métier protégées |
| Fichiers | Cloudflare R2 | Pièces jointes privées |
| IA | Appels serveur à l’API OpenAI | Conversation structurée, transcription, OCR optionnel |
| Facturation | API Stripe | Abonnements individuels et portail client |
| E-mails entrants | Gmail API et Microsoft Graph | Lecture des boîtes autorisées |
| Notifications | Web Push/VAPID et adaptateur e-mail Resend | Rappels hors de la page ouverte |

Les versions déclarées sont dans [package.json](package.json). Le lancement passe par [scripts/run-framework.mjs](scripts/run-framework.mjs), [vite.config.ts](vite.config.ts) et l’intégration Sites dans [build/](build/). Il ne faut pas remplacer cet ensemble par un déploiement Next standard sans vérifier la compatibilité avec les Workers, les bindings D1/R2 et l’authentification.

L’application est essentiellement un **monolithe modulaire** : un frontend et des routes serveur dans un même dépôt. Il n’est pas nécessaire de la découper en microservices pour terminer une première commercialisation. En revanche, les responsabilités internes doivent être mieux séparées.

## 5. Organisation des fichiers

| Emplacement | Ce qu’il contient | Quand intervenir ici |
|---|---|---|
| `app/` | Routes, pages, API et feuilles de style | Ajouter une page ou un endpoint |
| `app/decouvrir/` | Page marketing et styles associés | Promesses, offres, film et animations d’accueil |
| `components/tempo.tsx` | Assemblage principal de l’espace utilisateur | Relier navigation, données et modules |
| `components/calendar-view.tsx` | Affichages du calendrier | Modifier les vues et la lisibilité des créneaux |
| `components/event-editor.tsx` | Formulaire des rendez-vous et tâches | Champs, validation visible, suppression |
| `components/group-workspace.tsx` | Gestion des groupes | Membres, invitations, calendrier partagé |
| `components/mio-assistant.tsx`, `components/assistant-panel.tsx` | Panneau conversationnel de Mio et export de compatibilité | Messages, propositions, actions et voix |
| `components/mail-documents.tsx` | Interface Documents | Messageries, classement, famille et rappels |
| `components/getting-started.tsx` | Aides et visite guidée | Accueil après abonnement et découverte du produit |
| `components/ui/` | Briques d’interface réutilisables | Corrections communes de menus, dialogues, boutons |
| `hooks/` | Navigation et états réutilisables | URL de rubrique, vue du calendrier, progression |
| `lib/` | Règles métier et intégrations serveur | Autorisations, dates, IA, mails, paiements |
| `lib/supabase/` | Adaptation Supabase | Identité, RPC et accès serveur privilégiés |
| `db/schema.ts` | Modèle D1 déclaré avec Drizzle | Faire évoluer les tables D1 |
| `drizzle/` | Migrations SQL D1 et métadonnées | Évolution versionnée du schéma |
| `supabase/migrations/` | Migrations PostgreSQL, RLS et RPC | Évolution du stockage SaaS |
| `supabase/tests/` | Tests SQL d’isolation et de droits | Vérifier les frontières entre comptes |
| `tests/` | Tests métier, routes et intégrations simulées | Protéger les règles et les régressions |
| `public/` | Logo, médias, manifeste et service worker | Identité, PWA et ressources statiques |
| `scripts/` | Lancement, build, tests et outils de production média | Opérations reproductibles |
| `docs/saas/` | Cahiers des charges et comptes rendus datés | Historique et procédures détaillées |
| `.openai/hosting.json` | Identité du site, bindings `DB` et `BUCKET` | Conserver le lien avec le site existant |
| `work/`, `outputs/` | Captures, résultats et archives locales ignorées | Vérification et livraison locale |

`node_modules/`, `.wrangler/`, les fichiers `.env*` de travail, les caches et les archives ne font pas partie du code à publier. Les valeurs secrètes ne doivent jamais être ajoutées à ce document.

## 6. Pages et expérience utilisateur

### Pages de premier niveau

| URL | Fonction | Fichiers principaux |
|---|---|---|
| `/decouvrir` | Présentation, vidéo, démonstration, offres | `app/decouvrir/page.tsx`, `components/marketing-*`, `components/promo-video.tsx` |
| `/` | Espace utilisateur | `app/page.tsx`, `components/tempo.tsx` |
| `/connexion` | Inscription, connexion, récupération | `components/account-access.tsx` |
| `/auth/callback` | Retour des liens et connexions Supabase | `app/auth/callback/route.ts` |
| `/compte` | Profil et gestion du compte | `components/account-settings.tsx` |
| `/abonnement` | Choix Premium/Pro, essai, portail Stripe | `components/billing-settings.tsx` |
| `/entreprise` | Calcul du prix selon effectif et périodicité | `components/enterprise-calculator.tsx` |
| `/administration` | Indicateurs pour les administrateurs autorisés | `components/admin-dashboard.tsx` |
| `/installer` | Installation de la PWA | `app/installer/page.tsx` |
| `/confidentialite` | Notice actuelle | `app/confidentialite/page.tsx` |

Dans l’espace privé, les rubriques utilisent notamment `?page=calendar`, `today`, `tasks`, `professional`, `groups`, `documents`, `history` et `settings`. Le hook [use-workspace-navigation.ts](hooks/use-workspace-navigation.ts) maintient l’URL et les boutons précédent/suivant du navigateur sans rechargement complet.

### Principes de design à conserver

- Un calendrier léger, des actions principales visibles et des formulaires compréhensibles.
- Le bleu de Tymio et la mascotte Mio comme repères, avec un thème sombre cohérent.
- Des animations pour expliquer un changement, guider l’attention ou confirmer une interaction.
- Une saisie clavier toujours disponible lorsque la voix ne fonctionne pas.
- Des exemples marketing clairement identifiés comme exemples, sans données personnelles réelles.
- Des images et démonstrations conformes à l’interface du produit livré.

Les animations utilisent surtout le CSS, `requestAnimationFrame`, `IntersectionObserver`, le défilement et les événements du pointeur. Les modules tiennent compte de la réduction des animations et de la visibilité de l’onglet. La scène dite « 3D » est principalement une composition visuelle en perspective et parallaxe ; elle ne suppose pas un moteur 3D complet.

**Dette à corriger :** [app/layout.tsx](app/layout.tsx) importe de nombreuses couches de CSS ajoutées au fil des finitions. Elles fonctionnent ensemble, mais rendent les effets de cascade difficiles à prévoir. Regrouper progressivement les styles par composant et par responsabilité, avec comparaison visuelle à chaque étape. Ne pas ajouter une nouvelle couche de surcharge à chaque correction.

## 7. Comptes, identité et autorisations

### Deux chemins d’identité

Le pilote hébergé s’appuie sur la connexion ChatGPT fournie par Sites. En développement local, le projet utilise une identité fictive. Le chemin SaaS prévoit Supabase Auth pour les inscriptions et sessions propres à Tymio.

Les points d’entrée sont [app/chatgpt-auth.ts](app/chatgpt-auth.ts), [lib/tempo-server.ts](lib/tempo-server.ts), [lib/supabase/server.ts](lib/supabase/server.ts) et les routes `/api/auth` et `/auth/callback`.

Les en-têtes d’identité du pilote doivent rester derrière l’infrastructure de confiance Sites. Un serveur exposé directement ne doit pas accepter comme preuve d’identité des en-têtes librement fournis par un visiteur.

### Ordre d’une opération privée

1. Identifier le compte à partir de la session réelle.
2. Vérifier les droits de l’offre et de la ressource demandée.
3. Valider les champs reçus, notamment les identifiants, dates et versions.
4. Exécuter la règle métier et l’écriture autorisée.
5. Retourner un résultat ou une erreur compréhensible, sans divulguer de données privées.

Le navigateur ne choisit jamais le `user_id` propriétaire de l’action. Un bouton masqué ne remplace pas un contrôle côté serveur. Le retour `checkout=success` de Stripe ne constitue pas une preuve de paiement.

### Rôles actuels

Les types prévoient `owner`, `editor` et `reader`. Les règles actuelles des groupes réservent les modifications au propriétaire/leader : il ne faut pas déduire du seul nom `editor` qu’un membre peut tout modifier. L’interface et les contrôles serveur/SQL doivent rester alignés.

L’accès pilote peut activer des fonctions avancées alors que `paid` reste faux. Ce cas sert à la recette ; il ne doit pas être utilisé pour simuler l’existence d’un abonnement client en production.

### Bascule d’identité à préparer

Un compte ChatGPT et un compte Supabase n’ont pas naturellement le même identifiant. La migration doit établir une correspondance après preuve de contrôle des deux identités, puis traiter calendriers, membres, historiques, documents, fichiers et données annexes. Une simple modification de variable d’environnement ne migre pas ces informations.

Ne pas faire une fusion automatique sur la seule ressemblance d’une adresse e-mail. Préparer une sauvegarde, un journal de correspondance, des contrôles de volumes et un retour arrière.

## 8. Données et stockage

### Une architecture hybride assumée

| Famille | Mode pilote | Mode de données Supabase | Point d’attention |
|---|---|---|---|
| Profils métier, préférences, calendriers, membres, éléments, historique | D1 | PostgreSQL/RPC | Migration et parité fonctionnelle nécessaires |
| Liste du jour et notifications internes | D1 | PostgreSQL/RPC | Respecter les mêmes autorisations |
| Métadonnées des documents et références de fichiers | D1 | PostgreSQL | Enregistrements atomiques et isolation |
| Fichiers joints | R2 | R2 | Ils ne passent pas automatiquement dans Supabase Storage |
| Connexions e-mail, OAuth, jetons chiffrés, curseurs et verrous | D1 | D1 | Service à maintenir après la bascule |
| Client Stripe, abonnements reçus, événements et verrous | D1 | D1, avec droits répercutés vers Supabase | Cohérence entre deux stockages |
| Quotas IA et import/synchronisation | D1 | D1 | Contrôle serveur des usages |
| Préférences push/e-mail et abonnements push | D1 | D1 | Liens avec l’identité du compte |
| Notes privées après rendez-vous | D1 | D1 | Identité et occurrence à conserver |
| Configuration Entreprise | D1 | D1 | Configuration commerciale, pas licences |
| Progression de la visite guidée | D1 | D1 | Par utilisateur, type de parcours et version |

La présence d’anciennes tables ou d’un brouillon SQL ne prouve pas qu’elles sont utilisées. Le dossier `supabase/drafts/` est préparatoire ; ce sont les migrations appliquées et les adaptateurs actifs qui déterminent le fonctionnement.

### Principales entités

| Entité | Contenu et relation |
|---|---|
| `profiles` | Identité applicative et préférences |
| `calendars` | Propriétaire, nom, couleur, caractère partagé, type personnel/professionnel |
| `members` | Association utilisateur/calendrier et rôle |
| `items` | Rendez-vous et tâches dans un modèle commun, avec version |
| `history` | Avant/après d’une action et possibilité d’annulation contrôlée |
| `invitations` | Jeton, calendrier, échéance, usage, révocation, cible éventuelle |
| `inbox_notifications` | Notifications internes au compte |
| `daily_entries`, `daily_generations` | Éléments du jour et préparation quotidienne |
| `mailboxes`, `mail_oauth` | Connexions et état temporaire OAuth |
| `mail_documents`, `mail_files`, `mail_seen` | Documents retenus, pièces jointes, traitement/déduplication |
| `mail_write_locks` | Coordination des écritures documentaires |
| `plan_entitlements` | Droits reconnus à partir de la facturation dans D1 |
| `billing_customers`, `billing_subscriptions`, `billing_events`, `billing_locks` | Références Stripe, traitement des événements et concurrence |
| `ai_usage` | Compteurs d’usage par utilisateur, site et journée |
| `notification_preferences`, `push_subscriptions`, `reminder_deliveries` | Canaux choisis, destinations push et suivi des envois |
| `scheduler_runs` | Traces d’exécution des tâches planifiées |
| `event_notes`, `event_note_preferences` | Notes privées liées à une occurrence et préférence d’affichage |
| `enterprise_configurations` | Effectif et périodicité choisis |
| `onboarding_progress` | État et étape de la visite, encart masqué ou visible |
| `account_deletions` | Suivi d’une suppression pouvant nécessiter une reprise |

Les tables PostgreSQL portent généralement un préfixe `tymio_` et possèdent leurs propres règles SQL. Les migrations D1 vont actuellement de `0000` à `0010`, cette dernière ajoutant la progression de première utilisation.

### Structure d’un rendez-vous ou d’une tâche

Le type [Item](lib/tempo-types.ts) réunit notamment : identifiant, calendrier, version, type `event` ou `task`, titre, catégorie, début/fin, échéance, durée, priorité, statut, lieu, notes, rappel, récurrence, fin de récurrence, fuseau, participants, personnes attribuées et exceptions.

Les participants saisis librement ne sont pas équivalents aux utilisateurs réels d’un groupe. Les `assigneeIds` doivent correspondre à de véritables membres autorisés. Les notes de l’événement peuvent appartenir au calendrier partagé ; les notes de fin de rendez-vous sont privées et stockées séparément.

## 9. Calendrier, tâches et groupes

### Enregistrement d’un événement

```text
Formulaire ou proposition Mio
    → endpoint d’écriture
    → session et droit sur le calendrier
    → validation des champs et des personnes attribuées
    → contrôle de version et conflits horaires
    → écriture + historique
    → actualisation de l’interface
```

Les vues jour, trois jours, semaine et mois s’appuient sur [components/calendar-view.tsx](components/calendar-view.tsx). Le moteur de dates, de récurrences et de disponibilités se trouve dans [lib/tempo-types.ts](lib/tempo-types.ts).

Les dates utilisent des instants ISO et un fuseau explicite. Les horaires inexistants lors d’un changement d’heure sont refusés ou omis selon le contexte. La récurrence prévoit quotidien, hebdomadaire, mensuel, fin de série et exceptions. Les conflits d’une série sont évalués sur une fenêtre de 366 jours : ce n’est pas une preuve d’absence de conflit sur une durée illimitée.

### Concurrence et annulation

Chaque élément possède une version. Si deux personnes modifient le même objet, le serveur doit refuser une sauvegarde fondée sur une version dépassée au lieu d’écraser la modification précédente. L’historique permet certaines annulations seulement lorsque l’objet n’a pas été changé depuis.

Les modifications d’occurrence passent par une route dédiée. Une série et son exception ne doivent pas être traitées comme deux créations indépendantes.

### Disponibilités

Le moteur recherche parmi les calendriers déjà accessibles. Il ne connaît pas les agendas privés des autres personnes. La recherche actuelle utilise les heures habituelles, évite les week-ends, avance par pas de 15 minutes et limite ses propositions. Cela convient à un premier produit, mais ne remplace pas une optimisation complète d’équipe, des disponibilités négociées ou la prise en compte automatique des trajets.

### Synchronisation de l’interface

L’espace charge `/api/state`, puis l’actualise environ toutes les 20 secondes et après certaines actions. Ce mécanisme est du **polling**. Il faut le distinguer de Supabase Realtime, qui n’est pas le mécanisme général actuel de l’espace utilisateur.

Pour de gros comptes, le chargement complet de l’état, les filtres côté client et les éléments JSON deviendront coûteux. Prévoir ensuite pagination, chargement par période, index utiles et invalidations ciblées, après mesure.

### Interopérabilité

L’export JSON et ICS existe. Il ne représente pas une synchronisation bidirectionnelle avec Google Calendar, Apple Calendar ou Outlook Calendar. Les connecteurs Gmail/Outlook décrits plus loin lisent les **e-mails**, pas les calendriers de ces fournisseurs.

## 10. Mio : conversation, actions et voix

### Les différentes couches

| Couche | Fichiers | Fonction |
|---|---|---|
| Présence visuelle | `mio-avatar.tsx`, `mio-companion.tsx`, `workspace-mio.tsx`, styles Mio | Expressions et retours d’état |
| Conversation | `components/mio-assistant.tsx`, réexporté par `assistant-panel.tsx` | Messages, brouillons, confirmations et liens |
| Voix | `lib/mio-voice.ts`, `/api/transcribe` | Micro, dictée, transcription et lecture |
| Compréhension simple | `lib/assistant.ts`, `lib/mail-assistant.ts` | Commandes déterministes et réponses de repli |
| Compréhension IA | `app/api/assistant/route.ts` | Contexte, appels OpenAI et boucle d’outils |
| Outils et validation | `lib/assistant-tools.ts`, `lib/assistant-proposals.ts` | Accès limité aux données et propositions contrôlées |
| Dépenses et disponibilité | `lib/ai-service.ts` | Quotas, choix de modèle, erreurs fournisseur |

### Chemin d’une demande

1. L’utilisateur écrit ou active lui-même le micro.
2. La voix devient du texte ; le texte et le contexte utile sont envoyés au serveur.
3. Le serveur retrouve les données autorisées et les droits réels.
4. Mio utilise le mode simple ou le fournisseur IA disponible.
5. Les outils consultent les données autorisées ou préparent des propositions.
6. Les propositions sont validées : calendrier, champs, dates, versions, personnes attribuées.
7. L’interface les présente ; la politique d’autonomie détermine ce qui nécessite confirmation.
8. L’écriture finale passe par les API métier habituelles, avec leurs propres contrôles.

Une réponse du modèle n’est donc pas une écriture en base. Le mode assisté garde la validation ; l’option d’autonomie personnelle existante permet certains ajouts/modifications personnels proposés en mode IA. Les suppressions et changements de groupe restent à confirmer. Il faut rendre cette différence visible lors du réglage de l’autonomie.

### Outils disponibles pour le modèle

- `prepare_calendar_actions` : préparer création, modification ou suppression ; ne sauvegarde rien directement.
- `search_documents` : retrouver des documents personnels autorisés.
- `get_new_documents` : consulter les documents récents.
- `find_available_slots` : calculer des créneaux dans le périmètre accessible.
- `get_daily_summary`, `get_weekly_summary` : résumer la période demandée.
- `sync_mailboxes` : traiter une étape de synchronisation sur demande explicite, dans des limites définies.

Le dernier outil a un effet sur l’import documentaire ; il ne s’agit pas d’une simple lecture. Le code impose une demande explicite et ne lui donne pas le droit d’envoyer ou de supprimer des e-mails dans la messagerie.

### Limites actuelles importantes

- Historique envoyé : au maximum les huit derniers messages retenus.
- Contexte initial du calendrier : jusqu’à 250 éléments, avec indication de troncature.
- Boucle fournisseur bornée à quatre tours et six appels d’outils, avec délais maximum.
- Modèle par défaut dans le code : `gpt-5-mini`, modifiable par configuration serveur ; aucun changement automatique de fournisseur n’est nécessaire pour cette architecture.
- Requêtes OpenAI configurées avec `store:false`. Cela ne signifie pas que les données restent sur l’appareil : le contexte nécessaire est transmis au service externe.
- Quotas du pilote : 40 demandes par utilisateur et 200 pour le site par jour UTC ; transcription et OCR utilisent aussi ce mécanisme. Ce sont des compteurs de requêtes, pas un plafond financier garanti.
- Les modifications de séries par conversation restent limitées ; l’éditeur reste la voie de référence.
- Une suite d’actions peut réussir partiellement. L’utilisateur doit voir ce qui a été enregistré et ce qui reste à appliquer.

### Voix : ce qui existe réellement

La dictée s’appuie sur les capacités du navigateur, avec un secours par enregistrement/transcription serveur lorsque disponible. La transcription serveur utilise actuellement `gpt-4o-mini-transcribe`. La lecture utilise la synthèse vocale du navigateur.

Ce n’est pas encore une conversation audio continue de type agent temps réel. L’animation de réponse suit les événements de parole ; elle ne mesure pas le volume audio réel de la voix synthétisée. La capture micro est volontaire et doit être arrêtée à la fermeture, au changement de contexte ou à l’annulation.

**Évolution recommandée :** mesurer d’abord le taux de réussite des demandes usuelles, les ambiguïtés et le coût par action. Ajouter ensuite des outils spécialisés et une recherche de contexte plus fine, avant de rendre l’agent plus autonome.

## 11. E-mails, documents et famille

### Le besoin utilisateur

Retrouver les informations administratives utiles, les classer, repérer des échéances et proposer des rappels. Pour une famille, cela inclut les messages d’école, de cantine, d’activités et les documents nécessitant une réponse.

**La portée actuelle est un classement dans Tymio.** Le code ne constitue pas un agent général qui range, archive, répond et supprime des messages directement dans Gmail ou Outlook.

### Le pipeline documentaire

```text
Consentement et période de lecture choisie
    → OAuth Google / Microsoft
    → jetons chiffrés conservés côté serveur
    → lecture d’une page de messages
    → déduplication et analyse MIME
    → extraction du texte des e-mails et pièces jointes
    → règles de classement administratif / famille / école
    → métadonnées dans D1 ou PostgreSQL
    → fichiers dans R2 privé
    → affichage Documents + recherche depuis Mio
    → éventuel rappel proposé, à vérifier et confirmer
```

Fichiers principaux : [mail-providers.ts](lib/mail-providers.ts), [mail-sync.ts](lib/mail-sync.ts), [mail-server.ts](lib/mail-server.ts), [mail-domain.ts](lib/mail-domain.ts), [mail-document-store.ts](lib/mail-document-store.ts), [mail-extraction.ts](lib/mail-extraction.ts), [mail-ocr.ts](lib/mail-ocr.ts) et [mail-rescan.ts](lib/mail-rescan.ts).

### Ce qui est automatisé, et ce qui ne l’est pas

Le classement initial repose principalement sur des règles déterministes appliquées au texte et aux noms de fichiers. L’IA peut intervenir pour l’OCR consenti et pour les questions posées à Mio. Il ne faut pas décrire le tri initial comme un agent IA universel déjà validé sur tous les messages.

Le texte des PDF est extrait avant d’appeler un OCR externe. Les images ou PDF numérisés peuvent demander une analyse supplémentaire, explicitement autorisée. Les originaux restent disponibles si l’extraction échoue.

Les informations extraites, notamment dates, montants et références, peuvent être incomplètes ou erronées. Un mail peut contenir à la fois une date d’activité, une date de paiement et une limite de réponse. L’interface doit conserver la source et demander une vérification avant de créer un rappel.

### Confidentialité familiale et professionnelle

Un document appartient au compte connecté. L’appartenance à un groupe ne donne pas accès aux e-mails des autres membres. Un rappel peut être proposé dans un calendrier personnel ; le partage avec un groupe doit être une action explicite distincte.

Les jetons des messageries sont chiffrés avec AES-GCM et liés à l’identité de leur propriétaire. Les pièces jointes ont des clés de stockage dérivées du compte et de leur empreinte ; leur téléchargement passe par une route authentifiée. Le HTML d’un e-mail ou d’une pièce jointe ne doit pas être servi comme une page active de confiance.

### Limites et montée en charge

Le code limite notamment un e-mail à 8 Mo, traite des pages allant jusqu’à dix messages et borne le travail d’extraction. Un PDF de plus de 40 pages sort du traitement textuel normal. Le traitement OCR d’une demande est lui aussi borné. Les messages déjà vus et les suppressions sont suivis pour éviter les réimportations indésirables ; une réanalyse explicite permet de reprendre certains messages ignorés.

Le planificateur traite actuellement une boîte éligible par passage, avec un budget de temps limité. Il possède une logique de reprise et de verrouillage, mais ce débit n’est pas dimensionné pour un grand parc d’entreprises. Une file de travaux, des mesures de retard, des reprises graduées et une politique de stockage sont à prévoir avant la montée en charge.

## 12. Rappels et notes après rendez-vous

### Deux chemins de rappel

Lorsque la page reste ouverte, le client vérifie périodiquement les rappels et affiche un message. Pour recevoir une notification lorsque l’application est fermée, le traitement doit venir du serveur, du planificateur et d’un canal accepté par l’utilisateur.

Les fichiers [notification-server.ts](lib/notification-server.ts), [notification-domain.ts](lib/notification-domain.ts), [job-auth.ts](lib/job-auth.ts) et [public/sw.js](public/sw.js) portent ce fonctionnement. Le push nécessite un abonnement de navigateur et des clés VAPID. L’e-mail applicatif utilise un adaptateur Resend et un expéditeur configuré.

Les e-mails de confirmation et de récupération Supabase Auth constituent un circuit distinct des rappels applicatifs. Configurer l’un ne suffit pas à valider l’autre.

### Notes privées de fin de rendez-vous

Une invitation à prendre des notes est prévue après les rendez-vous terminés. L’utilisateur peut dicter ou écrire, corriger puis enregistrer. La clé de la note associe le compte, l’événement et l’occurrence ; les récurrences ne mélangent donc pas leurs comptes rendus.

La proposition visible dans l’application regarde les rendez-vous terminés récents, avec une fenêtre de 24 heures. Le moteur push de fin de rendez-vous travaille dans une fenêtre plus courte, de 15 minutes. Une panne dépassant la fenêtre ne doit pas être présentée comme une garantie d’envoi différé : la politique de rattrapage reste à définir pour les usages exigeants.

Les notes sont privées, protégées par version et ne remplacent pas les notes partagées d’un événement. La dictée ne démarre pas automatiquement. Le texte privé n’est pas affiché sur l’écran verrouillé dans la notification prévue.

La réception réelle sur appareils, application fermée, demeure un critère de recette obligatoire. Un test dans un navigateur redimensionné ne remplace pas cette vérification.

## 13. Offres, paiement et rentabilité

### Catalogue actuellement déclaré

| Offre | Mensuel | Annuel | État fonctionnel |
|---|---:|---:|---|
| Gratuit | 0 € | 0 € | Calendrier personnel et partagé |
| Premium | 8,99 € | 89,99 € | Fonctions individuelles avancées existantes |
| Pro | 14,99 € | 149,99 € | Prix distinct, mêmes droits avancés que Premium aujourd’hui |
| Entreprise | Calcul progressif selon l’effectif, HT | Dix fois le calcul mensuel, HT | Configuration seulement ; abonnement collectif absent |

Le premier abonnement individuel comporte sept jours d’essai, avec moyen de paiement requis. Le catalogue actuel remplace l’ancienne instruction « pas d’offre gratuite ». Les règles fiscales et l’affichage des taxes pour les offres individuelles doivent être vérifiés dans le paramétrage commercial final ; les montants ci-dessus reproduisent le code, sans inventer un statut TTC/HT absent de ce tableau de catalogue.

### Le problème Premium/Pro à résoudre

Les documents historiques et demandes successives ont mentionné une fonction supplémentaire Pro, notamment les automatisations avancées et les documents. Or [lib/saas-plans.ts](lib/saas-plans.ts) et [lib/billing-server.ts](lib/billing-server.ts) donnent aujourd’hui les mêmes indicateurs avancés aux deux abonnements payants, dont l’accès Documents.

**Il faut choisir et implémenter une vraie différence avant de vendre Pro comme une offre plus riche.**

Proposition à valider : conserver le calendrier assisté et les tâches dans Premium, puis réserver à Pro des automatisations définies et/ou une capacité documentaire supérieure. Autre option : réserver Documents à Pro si c’est la décision produit retenue. Dans les deux cas, mettre à jour ensemble le catalogue, les pages, les droits serveur, les RPC/RLS, les outils Mio, les quotas, les tests et la visite guidée.

Une ligne commerciale « automatisations avancées » ne suffit pas. Il faut préciser les déclencheurs, les actions autorisées, la confirmation, les limites et l’historique de chaque automatisation.

### Prix Entreprise actuel

Le calcul s’applique par tranches marginales, pour 2 à 1 000 personnes, responsable inclus :

| Rang de la licence | Prix mensuel par licence, HT |
|---|---:|
| 1 à 9 | 12,99 € |
| 10 à 49 | 10,99 € |
| 50 à 1 000 | 8,99 € |

Exemples issus du calcul existant : dix personnes coûtent 127,90 € HT/mois ; cinquante personnes coûtent 565,50 € HT/mois ou 5 655 € HT/an. Ajouter une personne ne fait pas baisser le total. La sélection est recalculée côté serveur et enregistrée, mais elle ne déclenche aucun abonnement.

### Chemin Stripe individuel

```text
Choix du plan et de la périodicité dans Tymio
    → endpoint serveur : prix autorisé, utilisateur, essai déjà utilisé ?
    → session Stripe Checkout
    → paiement/essai chez Stripe
    → webhook signé reçu par le serveur
    → mise à jour des abonnements et des droits
    → contrôle de /api/billing
    → accès et proposition de visite guidée
```

Les événements Stripe sont suivis pour permettre les reprises et éviter les effets en double. La mise à jour vers PostgreSQL, lorsque ce mode est actif, doit réussir ou laisser une erreur réessayable. La facturation doit rester consultable même lorsqu’une offre payante n’accorde plus d’accès avancé.

Les calendriers gratuits restent utilisables après expiration ; les éléments avancés doivent être conservés et protégés selon la politique du produit, pas supprimés à la simple fin d’essai.

### Rentabilité : ce qu’il faut mesurer

La grille actuelle n’est pas une preuve de rentabilité. Le coût dépend du volume de conversation, de la transcription, de l’OCR, du stockage, du trafic, des e-mails, des frais de paiement et du support.

```text
Contribution d’un abonnement
  = revenu hors taxes réellement conservé
  - coûts variables IA / audio / OCR
  - coûts variables stockage / trafic / notifications
  - frais de paiement et de facturation
  - coût de support attribuable

Rentabilité globale
  = contributions de tous les abonnements
  - coûts des comptes gratuits
  - frais fixes d’infrastructure, maintenance et exploitation
```

Définir des limites d’usage compréhensibles et mesurer des usages légers, moyens et intensifs avant d’annoncer de l’illimité. Les compteurs quotidiens du pilote ne constituent pas encore une politique commerciale par offre ou par licence.

## 14. Visite guidée et première utilisation

La visite publiée est portée par [components/getting-started.tsx](components/getting-started.tsx), [hooks/use-onboarding.ts](hooks/use-onboarding.ts), [lib/onboarding-guide.ts](lib/onboarding-guide.ts), [lib/onboarding-store.ts](lib/onboarding-store.ts) et `/api/onboarding`.

- Le compte payé confirmé reçoit une proposition de bienvenue si son parcours est nouveau.
- Un compte gratuit dispose du bouton **Aide** et des **Premiers pas**, sans être forcé dans une visite payante.
- Les étapes sont adaptées aux droits réels : calendrier, Mio/priorités si disponibles, groupes, documents si disponibles, préférences.
- La visite ouvre les vraies rubriques et met en évidence les zones concernées.
- L’utilisateur peut mettre en pause, essayer une fonction, recharger la page puis reprendre.
- Le guide ne crée pas automatiquement de rendez-vous et n’active pas le microphone.
- Les premiers pas suivent des actions réelles, comme la présence d’un rendez-vous ou d’un groupe.

La table `onboarding_progress` utilise une clé composée du compte, d’un parcours `free`/`paid` et d’une version. Les états sont `new`, `started`, `dismissed` et `completed`. Une montée en gamme ne détruit pas la progression gratuite. Un bouton permet de revoir la visite.

Après un retour Stripe, la page abonnement attend un droit payé `active` ou `trialing`, avec une attente bornée et une possibilité de réessayer. Elle ne débloque rien à partir de la seule URL.

À chaque nouvelle fonctionnalité, vérifier si le texte du guide, ses cibles visuelles et la liste des premiers pas doivent changer. Ne pas relancer automatiquement une longue visite à chaque petite mise à jour.

## 15. API et échanges entre les composants

Les routes ne sont pas des accès libres aux tables. Elles représentent des opérations métier protégées. Les données envoyées par le navigateur sont considérées comme non fiables.

| Route ou famille | Responsabilité | Contrôle essentiel |
|---|---|---|
| `/api/state` | État de l’espace : compte, calendriers, éléments, droits | Session et périmètre accessible |
| `/api/items` | Créer, modifier, supprimer rendez-vous/tâches | Droit d’écriture, schéma, version, offre |
| `/api/occurrence` | Modifier une occurrence récurrente | Cohérence série/exception et concurrence |
| `/api/calendars` | Créer, rejoindre, inviter, renommer, gérer un groupe | Propriété, invitation valide, droits des membres |
| `/api/settings` | Préférences utilisateur | Données validées et compte de la session |
| `/api/history` | Annuler une modification compatible | Historique propre au compte et objet non changé |
| `/api/daily` | Préparer et modifier la liste du jour | Offre, source autorisée et version |
| `/api/inbox` | Lire les notifications et les marquer comme lues | Notifications du compte seulement |
| `/api/assistant` | Conversation et propositions Mio | Offre, données autorisées, outils limités |
| `/api/transcribe` | Transformer un enregistrement en texte | Offre, taille du fichier, quota |
| `/api/mail` | Liste, import `.eml`, mise à jour, réanalyse et suppression | Propriété des documents et de la boîte |
| `/api/mail/connect` | Commencer une connexion Google/Microsoft | Consentement, fournisseur, période de lecture |
| `/api/mail/callback/[provider]` | Terminer OAuth | État OAuth et échange sécurisé |
| `/api/mail/sync` | Traiter une page d’une boîte | Propriétaire, verrou, quota et reprise |
| `/api/mail/ocr` | Extraction externe consentie | Document autorisé et quota |
| `/api/mail/file` | Télécharger une pièce jointe | Propriété, référence réelle, réponse non exécutable |
| `/api/notifications` | Préférences push/e-mail | Session, consentement et canal disponible |
| `/api/event-notes` | Préférences et notes privées après rendez-vous | Accès à l’occurrence, compte, version |
| `/api/onboarding` | Lecture et progression des aides | Compte, offre actuelle, étapes autorisées |
| `/api/auth` | Actions Supabase Auth | Origine, champs, session selon l’action |
| `/api/account` | État du compte et suppression | Identité et confirmation explicite |
| `/api/billing` | État, Checkout et portail client | Identité, prix autorisés, essai et verrous |
| `/api/billing/webhook` | Événements envoyés par Stripe | Signature, environnement, déduplication |
| `/api/enterprise` | Lire/enregistrer l’effectif et la périodicité | Compte et prix recalculé côté serveur |
| `/api/admin` | Statistiques d’administration | Identifiant présent dans la liste autorisée |
| `/api/jobs/run` | Lancer les travaux quotidiens, mails et rappels | Jeton serveur, sans dépendre d’une session navigateur |
| `/api/jobs/reminders` | Lancer les rappels seulement | Même authentification de tâche serveur |

### L’adaptateur Supabase

Les lectures et commandes SQL passent principalement par des fonctions RPC, dont `tymio_command`. La RLS, c’est-à-dire la restriction des lignes accessibles en fonction du compte, protège les tables métier. Les fonctions d’écriture refont les contrôles de propriété et de droits.

Les fonctions SQL privilégiées doivent conserver un chemin de recherche contrôlé, des permissions explicites et la validation de l’utilisateur. Le client Supabase de service est une autorité serveur : chaque opération doit appliquer le filtre du bon utilisateur, même lorsque la RLS est contournée pour un traitement administratif.

**Point de maintenance :** D1 et PostgreSQL réimplémentent une partie des mêmes règles. Il faut tester leur équivalence. Un écart relevé concerne la visibilité de certains libellés d’historique de tâches après passage en offre gratuite : la version SQL filtre davantage que la construction actuelle de l’historique dans `/api/state` en D1. Ce n’est pas un accès aux données d’un autre compte, mais c’est une règle d’offre à harmoniser.

## 16. Infrastructure et configuration

### Les environnements à distinguer

| Environnement | But | Données et règles |
|---|---|---|
| Développement local | Écrire et vérifier les modifications | Identité fictive, D1/R2 locaux, pas de preuve de paiement réel |
| Pilote hébergé actuel | Démonstration et validation privée | Données hébergées, accès Sites conservé privé lors du dernier contrôle |
| Recette commerciale | Tester comptes, paiements et fournisseurs | Comptes jetables/consentants, Stripe test, données de test isolées |
| Production commerciale cible | Servir de vrais utilisateurs | Droits, services, support, sauvegardes et supervision validés |

Le site hébergé n’a pas été rendu public dans le cadre de la rédaction de ce document. La page marketing peut être conçue pour le public tout en restant derrière l’accès privé de l’hébergement. L’indexation par les moteurs dépendra notamment de l’ouverture réelle du site et du domaine ; elle n’est pas acquise par la simple présence de `/decouvrir`.

### Familles de configuration

Les noms sont indiqués pour repérer les réglages ; **aucune valeur secrète n’est fournie ici**. [`.env.example`](.env.example) sert d’inventaire de départ.

| Famille | Variables principales | Usage |
|---|---|---|
| Origine | `TYMIO_SITE_ORIGIN` | URL canonique, liens de retour, notifications |
| Identité et données | `TYMIO_AUTH_PROVIDER`, `TYMIO_DATA_PROVIDER` | Choix du chemin Supabase/pilote |
| Supabase | `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` | Auth et accès serveur |
| Connexions de compte | `SUPABASE_GOOGLE_ENABLED`, `SUPABASE_APPLE_ENABLED` | Affichage des connexions configurées |
| IA | `OPENAI_API_KEY`, `AI_DEFAULT_MODEL`, `AI_ADVANCED_MODEL` | Fournisseur et modèles côté serveur |
| Stripe | `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, quatre `STRIPE_PRICE_*` Premium/Pro | Clients, prix et vérification des événements |
| Ouverture commerciale | `TYMIO_BILLING_ENABLED`, `TYMIO_COMMERCIAL_OPEN` | Garde-fous d’activation |
| Gmail | `GMAIL_CLIENT_ID`, `GMAIL_CLIENT_SECRET` | OAuth de lecture des e-mails |
| Outlook | `OUTLOOK_CLIENT_ID`, `OUTLOOK_CLIENT_SECRET` | OAuth Microsoft |
| Chiffrement mail | `MAIL_TOKEN_KEY` | Chiffrement des jetons stockés |
| Planificateur | `TYMIO_SCHEDULER_ENABLED`, `TYMIO_JOB_TOKEN` | Activation et authentification des tâches |
| Push | `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Signature et identité des envois Web Push |
| Rappels par e-mail | `RESEND_API_KEY`, `TYMIO_EMAIL_FROM` | Envoi applicatif et expéditeur |
| Accès spécifiques | `TYMIO_PRO_PILOT_USER_ID`, `TYMIO_ADMIN_USER_IDS` | Pilote et administration, sans les ouvrir à tous |

Des alias `TEMPO_*` sont encore reconnus pour compatibilité. Éviter de les supprimer globalement sans inventaire des déploiements existants.

### Deux paramètres à valider ensemble

Le fournisseur d’authentification et le fournisseur de données sont deux paramètres différents. Les fonctions `supabaseDataEnabled()` et `postgresRuntime()` n’utilisent pas exactement les mêmes conditions. Une configuration incohérente peut donc activer certaines opérations PostgreSQL alors que le reste de l’application suit encore un autre chemin.

Ajouter une validation centralisée de configuration qui refuse un état incohérent et explique quel service manque. Ne pas laisser chaque module découvrir cette incohérence au premier clic utilisateur.

### Ce qui peut avancer avant le domaine

La définition des offres, les droits, les licences, les tests, la préparation de la migration, le suivi des coûts, la qualité du code et une grande partie de la recette technique peuvent avancer avant l’achat du domaine. Les retours OAuth et webhooks peuvent être préparés sur une URL de recette stable si le fournisseur et l’hébergement l’autorisent.

Le domaine final sert ensuite à fixer l’identité publique, les adresses d’expédition et les URLs de production. Les redirections autorisées, webhooks et liens doivent alors être alignés. Le dernier état transmis indiquait un domaine non acheté ; cette information doit être revalidée au moment de l’activation.

**Attention aux appels entrants :** un webhook Stripe ou une tâche planifiée n’a pas la session de navigateur du propriétaire. Vérifier son accessibilité réelle à travers l’hébergement, ainsi que sa propre authentification. Ne pas résoudre ce problème en supprimant les contrôles sur les données privées.

## 17. Sécurité et exploitation

### Garanties à conserver dans le code

- Autorisations côté serveur et SQL, même si l’interface masque une action.
- Séparation entre calendrier personnel, calendrier partagé et document privé.
- Validation des origines et des schémas de requêtes.
- Versions sur les écritures concurrentes.
- Signature et traitement idempotent des événements Stripe.
- Consentement avant lecture de messagerie, micro et notifications.
- Jetons e-mail chiffrés et clés réservées au serveur.
- Fichiers téléchargés via une route autorisée, sans exécution de leur contenu.
- Contenu des e-mails et documents traité comme des données, jamais comme des instructions pour Mio.
- Journaux dépourvus de secrets et, autant que possible, de contenu personnel.

Ces mécanismes ne remplacent pas une revue de sécurité complète ni une validation des conditions d’utilisation et de conservation des données. Ne pas afficher une certification de conformité qui n’a pas été établie.

### Suppression de compte

[lib/account-deletion.ts](lib/account-deletion.ts) orchestre plusieurs systèmes : Supabase Auth/Postgres, D1, R2 et Stripe. La suppression autonome est conçue pour le compte Supabase de Tymio ; elle ne supprime pas le compte ChatGPT global.

Le processus contrôle notamment les abonnements et opérations en cours, marque le compte en suppression, nettoie les ressources, puis supprime l’identité Auth. Il conserve un état permettant de reprendre un échec. Un abonnement encore actif bloque le parcours prévu.

**Ce n’est pas une transaction unique.** Une panne peut survenir après le nettoyage d’un système et avant celui du suivant. Il faut tester ces situations avec un compte jetable et documenter la reprise avant ouverture commerciale.

### Ce qui manque pour exploiter sereinement

| Besoin | Résultat attendu |
|---|---|
| Supervision | Savoir qu’une route échoue, qu’un webhook est en retard ou qu’un job ne tourne plus |
| Suivi des coûts | Relier les dépenses IA, audio, OCR et stockage aux usages/offres |
| Sauvegardes | Sauvegarder D1/Postgres et préserver la correspondance avec R2 |
| Restauration | Reconstituer un compte ou un environnement et vérifier les fichiers |
| Support | Canal de contact, suivi des incidents, réponses aux utilisateurs |
| Conservation | Règles explicites pour documents, notes, journaux, suppressions et sauvegardes |
| Continuité | Mode dégradé en cas d’indisponibilité d’OpenAI, Stripe ou d’une messagerie |
| Capacité | Mesurer le délai de synchronisation et de notification selon le nombre de comptes |

L’administration actuelle fournit des compteurs, mais plusieurs indicateurs d’usage, de churn, d’erreurs et de coûts restent non instrumentés. Une estimation de MRR/ARR ne suffit pas à suivre la santé du produit.

## 18. Ce qu’il faut changer en priorité

### Priorité 0 — avant de promettre une offre commerciale complète

| Changement | Pourquoi | Fichiers/zones à travailler | Critère de réussite |
|---|---|---|---|
| Définir la différence Premium/Pro | Deux prix ne correspondent pas encore à deux niveaux fonctionnels | `saas-plans`, `billing-server`, pages d’offres, SQL, outils Mio | Une matrice unique de droits est appliquée partout et testée |
| Fixer le mode de production et migrer les identités | Éviter perte de données ou comptes dédoublés | `lib/supabase/*`, `tempo-server`, migrations, script de migration à créer | Compte pilote migré avec volumes, accès et fichiers vérifiés |
| Terminer inscription et récupération de compte | L’utilisateur doit être autonome | Auth, callbacks, configuration e-mails | Inscription/confirmation/récupération testées avec un vrai compte de recette |
| Valider la facturation individuelle réelle | Un produit Stripe dans le catalogue ne suffit pas | `billing-*`, webhook, secrets de recette | Essai, paiement, impayé, annulation et accès constatés de bout en bout |
| Activer l’IA réelle et vérifier son coût | Le mode simple ne couvre pas la promesse conversationnelle | `ai-service`, assistant, transcription, configuration | Conversations réalistes et scénarios d’erreur exécutés avec le fournisseur |
| Connecter et vérifier Gmail/Outlook | Les boutons ne prouvent pas la récupération | `mail-*`, OAuth, jobs | Deux synchronisations par fournisseur sans doublon, révocation comprise |
| Vérifier push et dictée sur appareils | Le navigateur de bureau ne reproduit pas toutes les contraintes mobiles | Voix, notes, notifications, PWA | Tests sur iPhone/Android et ordinateur avec permissions réelles |

### Priorité 1 — avant de vendre l’offre Entreprise

1. Créer l’organisation et séparer rôles de calendrier, d’administration et de facturation.
2. Construire l’abonnement collectif et la gestion de quantité de licences.
3. Attribuer/retirer les droits d’une licence sur le serveur.
4. Définir arrivée, départ et réattribution d’un salarié.
5. Définir le traitement des données personnelles et professionnelles.
6. Tester l’isolation entre deux entreprises et entre les espaces d’un même utilisateur.
7. Mettre en place la supervision des paiements, synchronisations et notifications.

### Priorité 2 — consolider la maintenance et la qualité

| Amélioration | Direction recommandée |
|---|---|
| Composant principal volumineux | Découper `components/tempo.tsx` en shell, chargement de données, navigation, actions et dialogues |
| Logique dupliquée D1/Postgres | Définir des contrats d’accès communs et tester les mêmes cas sur les deux moteurs |
| Règles d’offre dispersées | Centraliser les capacités et les quotas par plan, sans se limiter à `paid` |
| CSS accumulé | Ranger les styles par module, réduire les surcharges, conserver les captures de référence |
| Erreurs et chargements | Unifier les états attente, indisponible, réessayer, succès partiel et données périmées |
| État global trop large | Charger les événements par période et paginer les listes documentaires/historiques |
| Jobs limités | Mesurer le retard, ajouter une file de travaux et des reprises équitables si nécessaire |
| Documentation contradictoire | Actualiser le README et l’état du projet ; conserver les anciens rapports comme archives datées |

Il est préférable de faire ces refactorings par module, avec tests et comparaison visuelle, plutôt que de réécrire tout le projet d’un seul coup.

### À garder pour une phase ultérieure, selon la demande réelle

Synchronisation bidirectionnelle des calendriers externes, travail hors connexion complet, applications natives distribuées en boutiques, visioconférence, réservations publiques, SSO d’entreprise et provisionnement automatique des salariés peuvent être utiles. Ils ne sont pas tous nécessaires pour livrer une première offre fiable à de petites équipes. Ne pas les ajouter au périmètre de lancement sans besoin client et critères précis.

## 19. Architecture cible pour les entreprises

**Cette section décrit une proposition à construire. Les entités suivantes ne sont pas présentées comme déjà implémentées.**

### Modèle métier proposé

```text
Utilisateur
    ├── Espace personnel
    │      ├── Calendriers personnels
    │      ├── Documents privés
    │      └── Notes privées
    │
    └── Appartenance à une organisation
           ├── Rôle : responsable, administrateur, membre
           ├── Licence active ou inactive
           ├── Équipes / calendriers de l’organisation
           └── Autorisations métier

Organisation
    ├── Responsable de facturation
    ├── Abonnement collectif Stripe
    ├── Licences achetées / attribuées
    ├── Invitations et départs
    ├── Politique d’usage
    └── Journal d’administration
```

| Entité proposée | Rôle |
|---|---|
| `organizations` | Identité de l’entreprise, paramètres, propriétaire administratif |
| `organization_memberships` | Lien entre utilisateur et organisation, rôle et statut |
| `organization_invitations` | Invitation ciblée, expiration, acceptation, révocation |
| `organization_subscriptions` | Référence Stripe, périodicité, statut, quantité et échéance |
| `seat_assignments` | Attribution d’une licence payée à une personne |
| `organization_calendars` ou rattachement explicite d’un calendrier | Propriété et périmètre de partage professionnel |
| `organization_audit_events` | Historique des invitations, changements de rôle et de licence |
| `usage_counters` | Mesures/limites par utilisateur et organisation, sans contenu privé inutile |

Les noms définitifs seront choisis lors de la conception SQL. Le point important est de séparer **payer une licence**, **appartenir à une entreprise** et **pouvoir modifier un calendrier**.

### Règles à décider avant le code

- Une personne peut-elle appartenir à plusieurs entreprises ?
- Qui voit les notes d’un rendez-vous professionnel : l’auteur seul, ou l’organisation avec un partage explicite ? Le comportement actuel est privé.
- Qui conserve les rendez-vous d’un salarié sortant ?
- Une personne sans licence peut-elle seulement lire un calendrier ?
- L’effectif choisi compte-t-il les licences achetées ou uniquement les licences attribuées ?
- Quand une réduction d’effectif prend-elle effet, et quel comportement de prorata est présenté ?
- Une entreprise bénéficie-t-elle d’un essai, et selon quelles limites ? Le premier essai individuel existant ne répond pas automatiquement à cette question.

### Paiement collectif à construire

Le serveur doit convertir l’effectif en une configuration Stripe cohérente avec le calcul progressif existant. Le montant envoyé par le navigateur ne fait jamais autorité. Toute modification du nombre de licences doit être confirmée selon son effet réel sur la facture, puis synchronisée par événement serveur.

À l’échec du paiement ou à la fin du contrat, appliquer une règle documentée de restriction et de récupération des données. Éviter de désactiver des données personnelles qui n’appartiennent pas à l’organisation.

### Contrôles d’acceptation entreprise

Une première recette doit réunir au moins un responsable et deux salariés, puis une seconde entreprise distincte. Vérifier invitations, attribution des licences, création de calendriers, retrait d’un membre, changement de rôle, modification d’effectif et absence d’accès croisé. Tester aussi les liens directs et requêtes API, pas seulement les boutons visibles.

## 20. Plan de réalisation et critères de fin

L’ordre ci-dessous est recommandé. Il s’agit de jalons vérifiables, sans délai garanti ni pourcentage de finition artificiel.

### Jalon A — stabiliser le contrat produit

**Livrables :** une matrice Gratuit/Premium/Pro/Entreprise, une définition précise des automatisations et des limites d’usage, une liste des promesses publiables.

**Terminé lorsque :** la vitrine, les écrans d’abonnement, Stripe, les API et la visite guidée décrivent la même offre. Le Pro comporte un avantage réel et contrôlé.

### Jalon B — rendre les comptes et les données autonomes

**Livrables :** configuration Supabase cohérente, e-mails de compte fonctionnels, procédure de migration du pilote, sauvegarde et restauration testées.

**Terminé lorsque :** un nouvel utilisateur s’inscrit, confirme son adresse, retrouve ses données sur un second appareil, récupère son compte et ne voit aucune donnée d’un autre utilisateur. Le compte pilote conserve ses données après migration.

### Jalon C — valider le paiement individuel

**Livrables :** environnement Stripe de recette, prix reliés, webhook accessible et vérifié, portail configuré, essai unique.

**Terminé lorsque :** le compte reçoit exactement les bons droits après essai/paiement, les perd selon la règle prévue après expiration ou impayé, garde son calendrier gratuit, et ne gagne jamais de droits avec une URL ou un prix falsifié. Les événements en double ou dans le désordre ne changent pas ce résultat.

### Jalon D — vérifier la valeur de Mio et de Documents

**Livrables :** IA opérationnelle, corpus de demandes, Gmail et Outlook réels, import et OCR consenti, scénarios famille/école, suivi des coûts.

**Terminé lorsque :** Mio gère les demandes usuelles et les précisions, refuse les actions ambiguës/non autorisées, conserve les brouillons utiles et distingue proposition/enregistrement. Les documents se synchronisent deux fois sans doublon ; leurs dates sont vérifiables et aucun mail privé n’est partagé implicitement.

### Jalon E — réussir les usages mobiles et les rappels

**Livrables :** recette iPhone, Android et ordinateurs, permission micro, installation PWA, push, notes et mode dégradé.

**Terminé lorsque :** l’utilisateur peut utiliser la saisie sans micro, dicter volontairement, arrêter l’enregistrement, recevoir les notifications attendues et retrouver sa note. Les interruptions réseau et les refus de permission ne bloquent pas le calendrier.

### Jalon F — ouvrir progressivement le produit individuel

**Livrables :** domaine et identité publique, documents éditeur/support, supervision, procédure incident et petit groupe de testeurs consentants.

**Terminé lorsque :** les parcours essentiels ont été rejoués en environnement de production contrôlé, les erreurs sont visibles pour l’exploitant, les coûts sont suivis et une restauration a été démontrée. L’accès du site est alors ouvert explicitement selon le public décidé.

### Jalon G — commercialiser Entreprise

**Livrables :** organisation, licences, facturation collective, administration, départs et isolation testés.

**Terminé lorsque :** une entreprise peut souscrire et gérer ses salariés sans intervention manuelle, avec des droits exacts, une facture correcte et des données personnelles préservées. Jusqu’à ce jalon, présenter honnêtement le configurateur comme une préparation d’offre.

### Indicateurs utiles à suivre

Mesurer notamment : création du premier événement, achèvement de la visite, réussite des demandes Mio, corrections après proposition, délai de synchronisation mail, taux d’échec des jobs, conversion essai/payant, désabonnement, coût variable par compte actif et temps de support. Les seuils d’acceptation doivent être décidés à partir des premiers usages ; ils ne sont pas encore tous instrumentés.

## 21. Tests et publication

### Ce qui a été vérifié récemment

Pour la livraison de la visite guidée, 71 tests de la commande `npm test` ont réussi, ainsi que TypeScript, le build et le contrôle de présence de la clé locale dans les fichiers produits. Les parcours de visite, pause/reprise, adaptation aux droits et affichage mobile ont été vérifiés dans le navigateur.

Le retour d’abonnement a été testé avec un droit payé local simulé, puis sans ce droit : le premier redirige vers l’espace, le second reste en attente. **Aucun paiement réel n’a été effectué pour cette recette.**

Les rapports précédents contiennent aussi des tests de droits, documents, groupes et SQL. Leurs résultats sont datés ; ils ne remplacent pas une nouvelle recette lorsque ces modules changent.

### Commandes de travail

Depuis le dossier du projet, avec la version Node prévue par `package.json` :

```sh
cd /Users/augustin/Desktop/saas
npm run dev
npm run check
npm test
```

`npm run dev` utilise le serveur local du projet. La base locale et les données du site hébergé sont distinctes. Une clé configurée localement n’est pas transférée automatiquement à la production.

Des suites supplémentaires existent :

```sh
npm run test:api
npm run test:groups
npm run test:billing
npm run test:mail-storage
```

Lire leurs prérequis : certaines nécessitent un serveur local et créent des données de test ; d’autres simulent leurs fournisseurs. `npm test` ne lance pas toute la batterie spécialisée. Exécuter les tests destructifs ou de suppression uniquement dans l’environnement de recette prévu.

### Matrice de tests à maintenir

| Domaine | Cas indispensables |
|---|---|
| Comptes | Inscription, confirmation, récupération, session expirée, déconnexion |
| Isolation | Deux comptes, deux groupes, deux entreprises, accès direct par identifiant |
| Calendrier | Fuseaux, changements d’heure, récurrences, conflits et modification simultanée |
| Offres | Gratuit/Premium/Pro, perte d’accès, pilote, essai déjà utilisé |
| Stripe | Signature, événement doublé/désordonné, impayé, erreur de synchronisation |
| Mio | Ambiguïté, correction d’un brouillon, refus d’action, panne et quota |
| Messageries | Consentement, expiration du jeton, reprise, doublons, révocation |
| Documents | PDF/image non lisible, fichier volumineux, suppression et accès interdit |
| Notes | Confidentialité, occurrence, version, dictée annulée |
| Notifications | Consentement, endpoint expiré, interruption du job, appareil fermé |
| Visite guidée | Premier accès payé, plus tard, pause, recharge, reprise, relecture |
| UI | Clavier, focus, téléphone, thème sombre, réduction des animations |
| Suppression | Nettoyage multi-stockages, panne intermédiaire et reprise |

### Schémas et migrations

Après modification de `db/schema.ts`, générer une nouvelle migration avec `npm run db:generate`, puis relire le SQL. Ne jamais modifier une migration déjà appliquée. Les fichiers D1 et leurs métadonnées sont versionnés ensemble. Les migrations Supabase suivent leur propre chaîne.

Sur une base locale, appliquer seulement les migrations qui ne le sont pas encore, dans l’ordre. La migration D1 `0010` a déjà été appliquée à la base locale utilisée pour la recette de la visite : ne pas la rejouer sans connaître l’état de cette base.

### Publication

Le projet hébergé est lié à `.openai/hosting.json`. Réutiliser ce site, conserver ses bindings `DB`/`BUCKET` et son audience. Le workflow Sites prépare la source, lance le build, pousse la version exacte et crée l’archive avant publication. Les migrations hébergées sont appliquées dans cette chaîne.

Après publication, conserver l’identifiant de version, le commit et le résultat du déploiement. Si une migration a déjà été appliquée, un retour au code précédent ne l’annule pas automatiquement : privilégier des évolutions compatibles et un plan de restauration documenté.

La rédaction de ce document n’exige pas de publier une nouvelle version du site ; elle ne change ni les données ni les abonnements.

## 22. Décisions à prendre et transmission

### Ce que tu dois décider en tant que porteur du projet

| Décision | Résultat à fournir |
|---|---|
| Positionnement de lancement | Priorité particuliers/familles/indépendants, puis périmètre petites équipes |
| Différence Premium/Pro | Liste concrète des fonctions et limites de chaque offre |
| Automatisations | Déclencheurs, actions possibles, confirmation et historique attendus |
| Domaine et identité de l’éditeur | Nom retenu, informations de contact et d’exploitation |
| Budget d’exploitation | Enveloppe de recette et limites d’usage acceptables, à installer dans les services |
| Règles entreprise | Licences, rôles, départ d’un salarié, propriété des données |
| Données et support | Durées de conservation souhaitées, support et gestion des incidents |

Les accès fournisseurs doivent être renseignés dans leurs interfaces ou dans les champs sécurisés de l’hébergement, pas dans un message ni dans le dépôt. Les coordonnées de paiement, clés privées et mots de passe ne doivent jamais figurer dans un dossier de transmission.

### Ce que le développeur doit produire

Une matrice de droits appliquée, une configuration validée, une migration reproductible, des parcours fournisseurs réels testés, les modules Entreprise manquants, la supervision et une procédure de restauration. Chaque étape doit être accompagnée d’une preuve de fonctionnement dans son environnement, et non simplement d’une capture de bouton ou d’un message de succès simulé.

### Les documents à conserver et à remettre à jour

- [PENSE-BETE.md](PENSE-BETE.md) : historique des actions et accès, à compléter avec la visite guidée et la nouvelle feuille de route.
- [README.md](README.md) : point d’entrée technique à actualiser ; il contient encore le nom Tempo et des limites de la première version.
- [docs/ETAT-DU-PROJET.md](docs/ETAT-DU-PROJET.md) : état historique de début octobre, pas une photographie complète de la version actuelle.
- [Guide d’activation](docs/saas/TYMIO-ACTIVATION.md) : procédures existantes ; ses diagnostics de configuration doivent être datés et revalidés.
- [Offres du 21 octobre](docs/saas/OFFRES-2026-10-21.md) : calcul Entreprise et notes de rendez-vous.
- [Mio et famille du 17 octobre](docs/saas/TYMIO-MIO-FAMILLE-2026-10-17.md) : fonctionnalités et limites de la recette e-mails/IA.
- [Cahier des charges initial](docs/saas/CAHIER-DES-CHARGES.md) : vision de départ à lire avec les décisions plus récentes.

Ces fichiers historiques n’ont pas été réécrits dans le cadre de cette livraison documentaire. Le présent document donne le rapprochement entre la vision et le code actuel, sans effacer l’historique des décisions.

### Consigne à transmettre à la prochaine personne qui reprend le projet

> Reprendre le dépôt Tymio existant, sans recréer un autre site ni déplacer les données du pilote par défaut. Lire ce document, le pense-bête et les fichiers réellement concernés. Distinguer fonctions codées, services activés et parcours réellement validés. Commencer par la cohérence des offres et la mise en service des comptes/fournisseurs. Préserver la séparation des utilisateurs, les versions d’objets et les données privées. Pour Entreprise, construire organisations, licences et facturation collective avant d’annoncer le service opérationnel. Pour chaque modification, indiquer les fichiers changés, les tests réalisés et les limites restantes.

### Lexique rapide

| Terme | Signification dans Tymio |
|---|---|
| PWA | Site pouvant s’installer comme une application web |
| Backend | Code serveur qui contrôle les droits et exécute les opérations |
| API | Point d’entrée d’une opération entre interface et serveur |
| D1 | Base SQL Cloudflare utilisée par le pilote et plusieurs services |
| PostgreSQL / Supabase | Base et services d’identité prévus pour les comptes SaaS |
| R2 | Stockage des pièces jointes privées |
| RLS | Règles SQL limitant les lignes accessibles à un compte |
| RPC | Fonction SQL appelée depuis le serveur/client autorisé |
| Webhook | Message signé envoyé par un service, par exemple Stripe |
| OAuth | Autorisation d’accès à un fournisseur sans confier son mot de passe à Tymio |
| Entitlement / droit d’offre | Capacité réellement accordée à un utilisateur par son offre |
| Idempotence | Rejouer un traitement sans créer une seconde fois son effet |
| Polling | Actualisation répétée à intervalle régulier |
| Recette | Vérification d’un parcours complet avec des critères explicites |

---

**Point d’arrivée :** un utilisateur peut gérer son quotidien, comprendre les actions de Mio, payer le bon prix, retrouver ses données et obtenir de l’aide ; une entreprise peut gérer ses licences et ses salariés sans exposer les données privées. La prochaine progression utile doit être mesurée sur ces parcours, autant que sur la qualité visuelle.
