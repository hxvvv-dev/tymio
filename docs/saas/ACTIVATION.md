# Transition SaaS — état réel au 2 octobre 2026

## Livré

- Thème clair/sombre mémorisé et accès vocal prominent au-dessus du calendrier.
- Parcours Supabase SSR : inscription, connexion par mot de passe, OAuth Google/Apple si configurés, confirmation par callback PKCE, récupération/mise à jour du mot de passe, profil et déconnexion.
- Identité vérifiée via `auth.getUser()` sur chaque API privée. En mode Supabase, aucun repli sur les en-têtes ChatGPT ; une configuration absente refuse l'accès. Les identités Supabase sont préfixées pour éviter toute collision avec le pilote.
- Pages `/connexion` et `/compte`. Sans configuration, l'inscription est indisponible avec un message explicite. Le pilote reste utilisable.
- Migration PostgreSQL initiale : profils, calendriers, membres, événements, historique, abonnements, boîtes mail, documents et consommation IA. RLS, propriété immuable, jetons OAuth dans un schéma réservé, stockage privé, contraintes anti-doublons.
- Tarifs Premium/Pro centralisés dans `lib/saas-plans.ts` selon le cahier des charges. Aucun paiement ni droit Premium fictif.

## Activer et vérifier les comptes

1. Créer ou sélectionner un projet Supabase. Choisir la région et les options de facturation personnellement.
2. Relever l'URL du projet et la **publishable key**. Aucune `service_role` n'est nécessaire pour l'authentification ; ne jamais la mettre dans une variable publique ou dans un message.
3. Dans la configuration serveur locale puis hébergée, définir `TEMPO_AUTH_PROVIDER=supabase`, `SUPABASE_URL` et `SUPABASE_PUBLISHABLE_KEY`. Ne pas activer la variable tant que la configuration n'est pas complète.
4. Configurer la Site URL et les Redirect URLs : domaine de Tempo + `/auth/callback`, et localhost en développement. Activer la confirmation d'e-mail et configurer le fournisseur SMTP avant une ouverture grand public.
5. Google/Apple : configurer leurs applications OAuth dans Supabase, puis activer explicitement `SUPABASE_GOOGLE_ENABLED=true` / `SUPABASE_APPLE_ENABLED=true`. Leurs boutons restent absents avant activation.
6. Tester deux comptes réels : inscription/confirmation, connexion, rechargement, récupération du mot de passe, expiration/rotation, déconnexion. Vérifier qu'ils ne voient pas les événements de l'autre. Tester lecteur/éditeur/propriétaire sur un groupe.

## PostgreSQL : préparation, pas migration exécutée

Le calendrier continue à stocker ses données dans **D1**, avec contrôle des appartenances côté serveur. La migration `supabase/migrations/202610020001_saas_foundation.sql` prépare la cible PostgreSQL. Elle n'est pas exécutée ni utilisée par les API actuelles.

Après connexion à un projet réel : appliquer la migration sur une base de test neuve, lancer `supabase test db` (tests RLS dans `supabase/tests/isolation.sql`), implémenter les mutations transactionnelles PostgreSQL et l'adaptateur de données, puis organiser une migration explicite des données D1. Aucun rapprochement automatique entre un compte ChatGPT et un compte e-mail : une preuve d'identité est requise pour transférer les données.

La suppression de compte et l'export global devront couvrir les deux stockages tant que D1 est utilisé. Ils ne sont pas encore implémentés. Les déclencheurs SQL de suppression ne remplacent pas ce parcours.

## Suite du cahier des charges

1. Terminer et vérifier comptes, données PostgreSQL, export/suppression et sécurité.
2. Conserver les calendriers/tâches/groupes actuels, migrer les mutations avec transactions et contrôle de versions.
3. Routage IA, contexte pertinent et comptage mensuel/coûts ; la limite du pilote reste actuellement quotidienne. Crédits OpenAI à réapprovisionner avant tests réels.
4. Stripe : checkout, portail client, webhooks signés/idempotents, droits attribués par le serveur uniquement.
5. Google/Outlook/Apple Calendar : OAuth, mapping des événements, curseurs et anti-doublons.
6. Mail & Documents Premium : consentement, scan historique configurable, collecte incrémentale, chiffrement OAuth, classification, stockage et recherche.
7. Automatisations, notifications serveur et tableau de bord agrégé.

L'application reste privée pendant cette transition. La vitrine publique présente la version pilote. Les modules mail/documents, Stripe et les synchronisations ne sont pas encore fonctionnels et ne doivent pas être commercialisés comme livrés.

## Nouvelle règle commerciale — 2 octobre 2026

La dernière instruction utilisateur remplace les offres Free et l’essai de 14 jours du cahier des charges initial : **aucun abonnement gratuit permanent, essai de 7 jours puis abonnement payant**. Le catalogue local ne contient plus Free. Un compte sans abonnement possède un plan nul et un statut inactif dans la préparation PostgreSQL ; cela ne lui attribue aucun droit payant. Le schéma reste non appliqué et ses tests PostgreSQL doivent être exécutés sur le futur projet Supabase.

Stripe de test : liens Premium mensuel et annuel créés, chacun avec 7 jours d’essai et moyen de paiement requis. Portail client de test actif avec factures, moyens de paiement et résiliation. Ces réglages ne bloquent pas encore l’accès au calendrier pilote : il faut raccorder Checkout, vérifier les webhooks et appliquer les droits d’accès côté serveur. Une page de confirmation de paiement n’est jamais une preuve de paiement. L’éligibilité à un essai unique par compte doit aussi être contrôlée côté serveur lors de l’intégration.

## Préparation des comptes — suite du 2 octobre

Organisation Supabase `tempo` identifiée dans Chrome, aucun projet présent à la vérification. Formulaire de création préparé : Tempo, Europe, exposition automatique des tables désactivée et RLS automatique activée. Mot de passe et création laissés à l’utilisateur.

La page Mon compte charge désormais les informations de l’utilisateur vérifié depuis Supabase Auth : prénom, e-mail et confirmation. L’API `/api/account` ne retourne pas les tokens ni toutes les métadonnées ; réponse privée sans cache. Aucun identifiant arbitraire accepté dans cette API. Versions des deux bibliothèques Supabase fixées. Ces parcours restent désactivés tant que le projet réel et sa configuration ne sont pas disponibles. Calendriers toujours dans D1.

Les prix, pages d’essai et portail Stripe existent désormais aussi en production ; voir `work/STRIPE-PRODUCTION.md`. Webhooks et droits d’accès toujours à raccorder.


## Module Documents · 3 octobre 2026

La demande utilisateur réserve désormais Mail & Documents à Pro (14,99 €/mois). Voir [MAIL-DOCUMENTS.md](MAIL-DOCUMENTS.md) pour les fonctionnalités testées et la configuration Gmail, Outlook et Stripe encore nécessaire. Stockage du pilote D1/R2, pas encore Supabase.
