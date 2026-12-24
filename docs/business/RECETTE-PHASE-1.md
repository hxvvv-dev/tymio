# Tymio Business — recette de la phase 1

Date : 28 octobre 2026. Cette recette porte sur les fondations Business intégrées dans le dépôt `/Users/augustin/Desktop/saas`.

## Fonctionnalités intégrées

- Entrée Business depuis le calendrier personnel et la page Entreprise ; espace `/business` séparé.
- Création et changement d’entreprise, invitations à code unique de sept jours, révocation et rôles côté serveur.
- Catalogue, prix en centimes, catégories, seuils, recherche, tri, archivage réversible des fiches.
- Entrées/sorties de stock, motif obligatoire, quantités non négatives, versions, déduplication des mouvements et journal atomique.
- Clients et fournisseurs avec restrictions par rôle.
- Imports JSON de nouvelles fiches, entièrement annulés en cas d’erreur ; export des données autorisées et de l’historique, dans un instantané cohérent.
- Tableau de bord calculé sur les données enregistrées ; aucune recette, marge réalisée ou trésorerie fictive.
- Mio Business en lecture seule : résumé, stocks bas, références, contacts, calcul min/max et valeur indicative. Sources et méthode affichées. Dictée volontaire via le moteur navigateur existant ; pas de requête à un modèle externe pour ces analyses.
- Blocage de la suppression d’un compte dirigeant pour éviter une entreprise orpheline ; retrait des autres adhésions et pseudonymisation des auteurs lors de la suppression d’un compte non dirigeant.

## Vérifications exécutées

| Contrôle | Résultat |
|---|---|
| `npm test` | 88 tests réussis, dont 17 tests Business nouveaux |
| `npm run check` | TypeScript validé |
| `npm run test:api` | Authentification, origine, permissions, conflits, versions, occurrences et annulation du calendrier validés contre le serveur local |
| `npm run test:billing` | Tests du domaine, des routes, de l’intégration Stripe simulée et des droits réussis ; aucun paiement réel |
| `git diff --check` | Pas d’erreur d’espacement |
| Migration `0011_polite_angel.sql` | Appliquée une fois à D1 local ; tests également exécutés sur SQLite neuf avec toutes les migrations |
| Navigateur local | Création de deux entreprises ; produit avec prix français décimaux ; mouvement +3 ; client ; changement d’entreprise sans mélange ; export JSON téléchargé et vérifié ; réimportation du catalogue dans la seconde entreprise avec quantité initiale zéro |
| Mio dans le navigateur | Stock réel 3, minimum 5, maximum 20 → besoin calculé de 17 ; aucun achat exécuté |
| Mobile | Tableau de bord à 390 × 844 en clair et sombre ; largeur de page 390 px, pas de débordement horizontal global |

Les fixtures de navigateur étaient exclusivement locales : deux entreprises de recette et leurs données. Elles ne sont pas des données préremplies dans l’espace hébergé. Les tests d’isolation entre utilisateurs, de concurrence et de révocation utilisent des identités de test et une vraie base SQLite, sans donner accès à des tiers.

## Limites à garder visibles

- Hébergement actuellement privé au propriétaire. Un code Business ne donne pas, à lui seul, accès au site : la personne doit d’abord disposer d’un accès à l’application et d’un compte opérationnel.
- Ce pilote ne crée pas d’abonnement Business, de licence Stripe collective ou d’engagement financier.
- Les données Business restent dans D1, même si l’authentification personnelle utilise Supabase. Aucune migration du calendrier personnel vers les entreprises.
- Stock principal unique, quantités entières, prix en EUR ; pas de réservations, de lots, de commandes ou de multi-entrepôts dans cette phase.
- Limites : 20 entreprises par utilisateur, 200 membres par entreprise, 1 000 produits, 1 000 contacts. L’interface importe au maximum 100 fiches et 480 Ko ; l’API refuse un corps supérieur à 512 000 octets. Les listes de mouvements/audit affichent les 100 plus récents ; l’export refuse explicitement plus de 10 000 lignes d’historique au lieu de tronquer silencieusement.
- Les suggestions de Mio utilisent des règles déterministes, sans saisonnalité ni prévisions. Il n’exécute pas de commandes, de paiements, de modifications comptables ou d’envois d’e-mails.
- Le microphone physique, les invitations entre comptes réels hébergés et la restauration d’une sauvegarde de production n’ont pas été recettés dans cette livraison.
- Clôture et transmission d’une entreprise à développer : un dirigeant doit les organiser avant de supprimer son compte. Le journal n’est pas un système d’archivage légal certifié ; une politique de conservation reste nécessaire avant l’ouverture commerciale.
- Devis, factures, comptabilité, banque, RH, logistique, projets et abonnements modulaires restent aux phases suivantes.

L’[architecture Business et le backlog](TYMIO-BUSINESS.md) décrivent ces phases et leurs critères d’acceptation. Le résultat de publication est à vérifier séparément dans le retour du service d’hébergement ; les tests ci-dessus ne constituent pas une preuve de mise en ligne.
