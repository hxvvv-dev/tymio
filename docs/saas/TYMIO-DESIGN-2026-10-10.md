# Tymio — refonte visuelle et accueil marketing

Travail appliqué au pilote existant et à sa page `/decouvrir`.

## Direction et références

Bleu nocturne, lavande, cyan et accents pastel ; logo Mio conservé. Hiérarchie des titres, surfaces plus structurées, transitions courtes et icônes SVG par fonction.

Références observées : Framer, les exemples d'icônes animées de SVGator et la vidéo Dribbble fournie (TrafficTrace, cartes pastel, transitions de fenêtres et indicateurs de progression). Les illustrations de produit sont réalisées dans l'interface ; aucun média tiers n'est intégré.

## Application

- Navigation, calendrier, tâches, documents, groupes et fenêtres harmonisés.
- Bandeau Mio avec accès vocal/écrit et raccourcis ; animations liées aux états réels de l'assistant, confirmation après enregistrement.
- Résumé des tâches et progression de la liste du jour à partir des données réelles.
- Transitions de pages/dates, apparitions au défilement, icônes sémantiques au survol/activation.
- Fermeture du menu mobile après choix d'une rubrique ; champs de la liste du jour redimensionnés.
- Réduction des mouvements respectée ; animations ambiantes activées à l'écran et suspendues lorsque le document est masqué.

## Accueil marketing

- Proposition de valeur « Moins dans la tête. Plus dans la vie. ».
- Démonstration interactive locale : agenda, tâches cochables avec progression, calendrier de famille. Ces exemples n'écrivent aucune donnée réelle.
- Présentation visuelle des usages, section Mio, aperçu multi-appareils, offre Premium mensuelle/annuelle et FAQ dépliable.
- Tarifs issus du catalogue public : 8,99 €/mois ou 89,99 €/an ; 7 jours d'essai puis abonnement, aucun forfait gratuit permanent.
- État pilote privé et intégrations en cours d'activation indiqués ; aucun faux témoignage ni chiffre de clientèle.

## Vérifications

- TypeScript : valide.
- API locale : accès, droits, conflits, versions, événements récurrents, annulation et persistance validés.
- Groupes : création, renommage, invitations uniques, lecture seule et refus d'escalade validés.
- Liste du jour : ajout, coche, report et conflit de version validés.
- Mio : transitions, refus micro, interruption et transcription de secours validés avec médias simulés, sans fournisseur réel.
- Navigateur : vues application ordinateur/tablette/téléphone ; thèmes clair/sombre ; navigation, ouverture Mio et formulaire événement.
- Marketing : démonstrations, tâche cochée, tarif annuel, FAQ ; rendu mobile 390 px sans débordement horizontal ; aucune erreur console sur la page vérifiée.

Les paiements réels, connexions Gmail/Outlook et IA avancée restent soumis aux étapes d'activation déjà listées dans le pense-bête. Aucun changement de secrets, partage, données de production ou droits d'abonnement dans cette refonte.
