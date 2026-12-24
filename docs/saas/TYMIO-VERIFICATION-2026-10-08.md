# Vérification Tymio — 8 octobre 2026

## Périmètre

Préparation avant achat du domaine. Le pilote conserve son identité Sites, D1 et R2 ; inscriptions et paiements publics restent fermés. Aucune donnée pilote migrée ou supprimée. Aucun paiement réel ni envoi d’e-mail.

## Vérifications réussies

- 18 tests de règles métier : calendrier, fuseaux/changements d’heure, récurrences, conflits, export, classification et liste du jour.
- Facturation : 6 tests de règles Stripe, intégration simulée (dont droits PostgreSQL, panne d’écriture puis nouvelle tentative), 22 refus de routes sans abonnement et accès autorisé pendant essai valide.
- API locale : authentification, origine, autorisations, versions, occurrences atomiques et annulation.
- Groupes locaux : invitations uniques, droits lecteur, refus d’escalade, création/renommage.
- Liste du jour locale : ajout persistant, coche, conflit de version, report et ouverture par Mio.
- Supabase : isolation des comptes, session révoquée, droits du leader, invitation ciblée/révocable, attributions, notifications, liste personnelle, rejet de version absente/périmée, refus après expiration, facturation lisible sans droits métier.
- Supabase planificateur : comptes payants seulement, fuseau local après 5 h, délai entre reprises, une génération réussie par journée, RPC de service inaccessible aux utilisateurs.

Les tests SQL sont dans `supabase/tests/` et s’annulent avec ROLLBACK. Trois comptes fictifs servent aux tests de groupes et sont supprimés à la fin. Le contrôle de sécurité Supabase ne relève aucun WARN/ERROR ; les quatre INFO concernent des tables privées volontairement inaccessibles directement, RLS activée sans politique d’accès client.

## Correspondance des migrations

| Fichier local | Version enregistrée dans Supabase |
| --- | --- |
| 20261008102209_tymio_groups_daily_access.sql | 20261008103302 |
| 20261008103451_tymio_daily_scheduler.sql | 20261008103736 |
| 20261008103833_tymio_daily_version_guard.sql | 20261008104220 |

L’outil distant attribue son propre horodatage. Ne pas rejouer ces fichiers sur cette base comme de nouvelles migrations ; rapprocher l’historique avant un futur déploiement par CLI.

## Limites et suite

Le code du planificateur PostgreSQL nécessite la clé serveur Supabase sur l’hébergement. Les documents e-mail doivent encore être portés de D1/R2 ; les métadonnées PostgreSQL attendues par la nouvelle journée ne sont pas alimentées par l’ingestion actuelle. Cette incompatibilité interdit la bascule complète pour le moment. La synchronisation Stripe est simulée, les identifiants de production/sandbox manquent dans l’hébergement. La migration du compte pilote nécessite sauvegarde et liaison d’identités prouvée.

Restent également les connexions réelles Gmail/Outlook, la clé et les crédits IA, les e-mails transactionnels, la suppression complète sur compte jetable, les tests matériels et les informations éditeur. Le domaine seul ne suffira donc pas à ouvrir les inscriptions. Aucun de ces tests n’est déclaré réussi par compilation.
