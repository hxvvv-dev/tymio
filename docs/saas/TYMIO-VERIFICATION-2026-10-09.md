# Vérification Tymio — 9 octobre 2026

## Portage Documents

Le mode Supabase utilise désormais `tymio_documents` et `tymio_document_files` pour les métadonnées. Import, correction de catégorie/date, OCR (persistance), recherche, téléchargement autorisé et suppression passent par le même adaptateur que la liste de documents. La liste du jour lit ces métadonnées. Les boîtes OAuth et leurs travaux restent dans D1 ; les fichiers privés restent dans R2, servis exclusivement par la route authentifiée. Le pilote D1 continue de fonctionner.

Les messages sont dédupliqués par paire boîte/message sérialisée en JSON dans `provider_message_id`. En mode D1 OAuth, `mailbox_id` PostgreSQL est nul et l’identifiant de la boîte est conservé dans les métadonnées ; déconnecter une boîte ne supprime pas les documents. Toute migration historique doit reconstruire ce même identifiant, conserver les métadonnées source et copier les objets sous le préfixe du compte Supabase après preuve des identités.

Enregistrement PostgreSQL : document et références des fichiers dans une transaction, accès service uniquement et essai/abonnement valide exigé. Un fichier invalide annule l’ensemble. L’échec de métadonnées après upload peut laisser un objet non référencé ; la suppression complète du compte balaie son préfixe privé et nettoie aussi ces objets. Le nettoyage automatique des objets orphelins avant suppression du compte reste une optimisation à prévoir.

Suppression d’un document : masquer immédiatement son contenu, conserver les références jusqu’à réussite du nettoyage, préserver les fichiers encore utilisés par un autre document, puis retirer les références. Le marqueur du message est conservé pour ne pas le réimporter. L’ensemble s’exécute sous verrou de l’utilisateur. Suppression de compte : liste paginée et effacement du seul préfixe privé avant suppression Auth.

## Preuves

- `supabase/tests/documents.sql` réussi sur Supabase, transaction annulée : deux comptes, doublons par boîte, transaction atomique, refus de RPC service depuis un client, isolation documents/fichiers, apparition/retrait dans la liste du jour, expiration.
- `tests/mail-storage.mjs` réussi : SQLite réel en mémoire pour le pilote ; filtres de propriétaire PostgreSQL simulés ; conservation des fichiers partagés ; panne puis reprise ; messages supprimés non réimportés. Nettoyage du préfixe privé paginé avec interruption et reprise simulées.
- `tests/mail-api.mjs` réussi sur le serveur local : import MIME/PDF, classement, anti-doublons, correction, recherche, suppression, Premium et isolation.
- `tests/mail-sync-integration.mjs` réussi, fournisseurs simulés : reprise, messages ignorés dédupliqués, reconnexion et récupération après échec.
- Suite de facturation réussie après modification des statistiques.
- Statistiques PostgreSQL : appel service réussi, refus pour rôle authentifié. Comptes et documents réels dans cette base : zéro avant migration.
- Contrôle de sécurité Supabase : aucun WARN/ERROR ; quatre INFO sur tables privées délibérément fermées. [Explication du contrôle RLS sans politique](https://supabase.com/docs/guides/database/database-linter?lint=0008_rls_enabled_no_policy).

## Migrations appliquées

| Fichier local | Version distante |
| --- | --- |
| 20261009024124_tymio_document_runtime.sql | 20261009024348 |
| 20261009024416_tymio_admin_data_counts.sql | 20261009024523 |

Ne pas rejouer les migrations distantes sous leurs horodatages locaux : réconcilier l’historique avant utilisation future de la CLI.

## Limites restantes

La recette HTTP de ce nouveau chemin avec une véritable session Supabase nécessite encore la clé serveur dans l’hébergement. La base et ses règles ont été testées directement ; le fournisseur de données du pilote n’a pas été changé. Aucun ancien document transféré, aucune boîte réelle connectée, aucun OCR distant exécuté et aucun compte réel supprimé. Les tests ne remplacent pas la recette des fournisseurs, des paiements ni des appareils.
