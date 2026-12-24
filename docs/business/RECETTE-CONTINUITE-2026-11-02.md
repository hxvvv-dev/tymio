# Tymio Business — recette de continuité

Date : 2 novembre 2026. Dépôt : `/Users/augustin/Desktop/saas`.

**État de cette tranche : implémentée, vérifiée localement et compilée pour la production. Publication en attente de confirmation dans ce rapport.** Le pilote privé publié le 28 octobre reste la dernière publication confirmée à la rédaction. La [recette initiale](RECETTE-PHASE-1.md) est conservée sans modification comme historique.

## Changements réalisés

- Instantané de reprise `tymio-business-recovery` version 1, téléchargeable uniquement par le dirigeant : données de l’entreprise, produits avec prix, seuils, quantités et archives, contacts et archives.
- Import avec aperçu et confirmation, créant une entreprise distincte dont l’utilisateur courant est dirigeant. Les identifiants sont renouvelés ; les stocks positifs sont enregistrés comme mouvements initiaux. La source n’est pas modifiée.
- Restauration atomique et idempotente : même requête et même contenu ne créent pas une seconde entreprise ; un contenu différent avec la même clé est refusé.
- Transmission à un membre existant avec demande valable 48 heures, acceptation ou refus du destinataire, annulation du dirigeant. L’acceptation change les rôles atomiquement, révoque les anciennes invitations et écrit l’audit. Elle n’opère aucun changement Stripe.
- Invalidation des demandes devenues inapplicables, notamment après retrait d’un membre, même s’il rejoint ensuite au même horodatage. Nettoyage des transmissions et métadonnées de reprise lors de la suppression d’un compte non dirigeant.
- Lecture JSON des routes Business bornée en octets pendant le streaming, y compris sans `Content-Length`, avec refus des encodages UTF-8 invalides.

## Vérifications exécutées

| Contrôle | Résultat connu |
|---|---|
| `npm test` | 118 tests réussis |
| `npm run check` | TypeScript validé |
| Reprise sur SQLite | 9 tests : droits du dirigeant, validation, limites, 1 000 produits et 1 000 contacts, cohérence des stocks, rollback, idempotence et concurrence |
| Transmissions sur SQLite | 19 tests : session et origine, permissions, demande unique, acceptation/refus/annulation, expiration, versions, retrait/réadhésion, suppression de compte, concurrence, audit et absence de double effet |
| `npm run test:api` | Parcours API du calendrier validés contre le serveur local |
| `npm run test:groups` | Parcours API des groupes validés contre le serveur local |
| Facturation | Tests locaux du domaine, des routes, de l’intégration Stripe simulée et des droits réussis ; aucun paiement réel |
| Stockage des e-mails | Tests locaux D1/PostgreSQL et nettoyage de fichiers réussis avec fournisseurs/stockage simulés ; aucune boîte réelle synchronisée |
| Navigateur local — reprise | Téléchargement de l’instantané puis import dans une nouvelle entreprise : stock de 7 et client conservés ; entreprise source inchangée |
| Navigateur local — transmission | Demande à un membre fictif puis annulation validées dans l’interface |
| Mobile | Largeur 390 × 844 en clair et sombre, sans débordement horizontal ni erreur de console observée |
| Migrations locales | `0012_kind_songbird.sql` et `0013_outstanding_dragon_man.sql` appliquées à D1 local ; suites SQLite exécutées avec l’ensemble des migrations |
| Build de production | Réussi |
| Contrôle des secrets locaux dans le build | Réussi, sans fuite détectée par le contrôle |
| Publication de cette tranche | À confirmer ; ne pas déduire la mise en ligne des seuls tests locaux |

Les données du parcours navigateur sont des fixtures locales. Les deux entreprises fictives et leurs données ont été retirées de D1 local après recette. Les essais de rôles et de concurrence utilisent des identités de test et SQLite ; ils ne donnent pas accès au site à des personnes externes. Aucune recette de transmission entre deux comptes réels hébergés n’est revendiquée ici.

## Périmètre de la reprise

Le fichier est borné à 1 000 produits, 1 000 contacts et 7 500 000 octets ; la requête de restauration est limitée à 8 000 000 octets. Les erreurs de validation et dépassements sont explicites. La limite de 20 entreprises par utilisateur reste applicable.

Cette reprise opérationnelle ne restaure **ni l’ancien historique des mouvements et de l’audit, ni les membres/invitations, ni les calendriers, fichiers R2, identités Auth et abonnements**. Elle complète l’export historique existant sans constituer une sauvegarde intégrale après sinistre. La stratégie de conservation, la sauvegarde D1/R2/Auth et une restauration de production vérifiée restent à construire.

## Limites et prérequis restants

- La clôture définitive d’entreprise n’est pas implémentée. Un compte qui possède encore une entreprise reste protégé contre la suppression ; la transmission doit être acceptée pour lever cette responsabilité. Un dirigeant seul ne dispose pas encore d’un parcours de clôture.
- Les espaces personnel et Business restent séparés ; aucune migration des calendriers vers les entreprises n’est effectuée.
- L’hébergement reste privé au propriétaire. Les invitations Business ne changent pas son audience. Comptes réels, accès au site et récupération de compte doivent être validés avant une utilisation collective réelle.
- Configuration serveur relue le 1er novembre : Stripe et prix/webhook, clé serveur Supabase, OAuth Gmail/Outlook, clé OpenAI et service d’e-mails transactionnels absents de l’environnement hébergé ; ouverture commerciale et paiements désactivés. Les clés de chiffrement des messageries et VAPID sont présentes. Cet inventaire daté n’est pas un test de bout en bout des fournisseurs.
- Les crédits et la validité de la clé OpenAI doivent être revérifiés. Le refus `credit_balance_exhausted` du 17 octobre est historique ; aucun nouvel appel fournisseur n’est affirmé dans cette recette.
- Migration de l’identité et des données du pilote vers Supabase, e-mails de confirmation/récupération, vrais abonnements et webhooks, synchronisations Gmail/Outlook, conversation IA et notifications application fermée restent à recetter réellement.
- Checkout et licences Business, achats/réceptions, devis/commandes, réservations, factures, multi-entrepôts, finance, RH et autres modules ERP restent aux phases suivantes. Le stock actuel est unique, en quantités entières et en EUR ; Mio Business consulte des règles déterministes sans lancer d’achats ni de paiements.

Voir l’[architecture Business](TYMIO-BUSINESS.md) et le [pense-bête](../../PENSE-BETE.md) pour les critères des prochaines étapes. Les résultats de publication et le commit livré doivent être ajoutés après le retour du service d’hébergement.
