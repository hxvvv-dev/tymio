# Tempo — état de la première version

> **Document historique du 2 octobre 2026.** Les fonctions, limites et résultats fournisseurs ci-dessous décrivent cette première version et ne constituent pas un état actuel. Consulter le [rapport de continuité du 2 novembre 2026](business/RECETTE-CONTINUITE-2026-11-02.md), l’[architecture Business](business/TYMIO-BUSINESS.md) et le [pense-bête à jour](../PENSE-BETE.md) pour le suivi des travaux et des prérequis restants.

## Disponible dans le code

- Site de présentation `/decouvrir`, guide `/installer`, page `/confidentialite`.
- Application web installable sur iPhone, Android, Mac et Windows : manifeste, icônes, fenêtre autonome, page hors connexion.
- Connexion ChatGPT, calendrier personnel privé, base persistante D1 et actualisation entre appareils toutes les 20 secondes après hébergement.
- Rendez-vous et tâches : création, modification, suppression, catégories, lieu, notes, participants informatifs, rappels, durée, priorité, échéance et statut.
- Vues jour/semaine/mois, recherche, filtres, bilan du jour et planification d’une tâche dans un créneau libre.
- Récurrences quotidiennes, hebdomadaires, mensuelles ; fin de série ; exceptions ; modification d’une occurrence en transaction ; annulation.
- Fuseaux horaires et changements d’heure. Les horaires inexistants sont refusés en saisie et omis dans les séries. Conflits de séries vérifiés sur 366 jours à partir de leur début.
- Groupes : création, renommage, suppression, invitations à usage unique valables sept jours, lecteurs et éditeurs, contrôle des droits côté serveur.
- Historique personnel et annulation si l’objet n’a pas été changé depuis. Versions pour éviter d’écraser une modification concurrente.
- Assistant écrit : propositions OpenAI structurées, contexte des huit derniers messages, opérations multiples, confirmations, autonomie pour les ajouts/modifications des calendriers personnels.
- Dictée navigateur, lecture vocale des réponses ; transcription OpenAI de secours sur les navigateurs sans dictée.
- Mode commandes simples, explicitement identifié, lorsque l’IA n’est pas configurée ou que le fournisseur refuse une demande.
- Export JSON et ICS avec rappels, fuseaux et exceptions de récurrence.

## Vérifications effectuées le 2 octobre 2026

- Tests de domaine : changements d’heure, date mensuelle, exceptions, anciennes séries, créneaux disponibles, commandes françaises, ambiguïtés et export.
- Tests API locaux : authentification, origine des requêtes, droits, conflits, versions, persistance, modification atomique d’occurrence et annulations.
- Tests groupes locaux : création, renommage, invitation unique, refus d’écriture pour un lecteur et refus d’escalade des droits.
- Interface : calendrier de bureau, format téléphone 390 × 844, accès rapide à l’assistant et formulaires.
- Compilation TypeScript et build de production vérifiés avant livraison.

## Blocages externes et limites de cette version

La clé OpenAI « tempo » a été enregistrée uniquement dans `.env.local`, à l’emplacement approuvé. Elle est prévue pour expirer après 30 jours. Le test réel a reçu `429`, type `insufficient_quota`, code `credit_balance_exhausted`. Cela empêche de valider une conversation IA et la transcription de bout en bout. Aucun achat de crédits n’a été effectué.

Le compte API doit être rechargé ou ses limites corrigées. La clé locale n’est pas automatiquement transmise à l’hébergeur : le site en ligne utilise les commandes simples tant que le secret `OPENAI_API_KEY` n’a pas été configuré dans son environnement de production par un canal sûr et autorisé. Ne jamais envoyer une clé dans une conversation, une URL, Git ou du code client.

Cette livraison est une application web installable (PWA), pas quatre applications natives distribuées en boutiques. Aucun compte Apple Developer/Google Play ni certificat de signature n’a été créé. La publication sur les boutiques nécessite un chantier distinct.

Les rappels intégrés fonctionnent lorsque Tempo reste ouvert. Le service worker ne programme pas d’alertes en arrière-plan : il affiche seulement les notifications demandées par la page et gère leur ouverture. L’export ICS permet de confier les alertes au calendrier du téléphone. Les notifications serveur, le calcul des trajets et la préparation la veille restent à implémenter.

Le stockage est en ligne. La page hors connexion ne permet ni de consulter tous les événements hors réseau ni de les modifier. Les données locales de développement et celles du site publié sont séparées.

Les disponibilités des calendriers personnels d’autres membres ne sont jamais partagées implicitement. Le calcul de disponibilités communes avec consentement, les réponses aux invitations d’événement, les notifications de modification et les connecteurs Google/Apple/Outlook restent à ajouter. Les noms de participants sont actuellement informatifs : aucun e-mail n’est envoyé.

L’assistant ne modifie pas encore une série récurrente par conversation : il renvoie vers sa fiche pour choisir la portée. Les modifications multiples sont appliquées l’une après l’autre ; en cas d’échec, l’interface conserve les propositions restantes.

La notice de confidentialité décrit la version pilote. Les informations de l’éditeur, le support, les durées de conservation et la procédure de suppression de compte devront être précisés avant une exploitation commerciale.

## Protection des dépenses et des données

Les appels IA nécessitent une session authentifiée ; la clé reste côté serveur. Limites de cette version : 40 demandes IA par utilisateur et 200 pour le site par jour UTC, transcription comprise. Il s’agit de limites de requêtes, pas d’un plafond financier garanti : configurez aussi le budget du projet API. Le contexte est limité à 250 éléments de calendrier et huit messages ; les très grands agendas demandent une recherche côté serveur plus fine.

La facturation API est distincte de l’abonnement ChatGPT. Pour des expériences simples, le guide OpenAI suggère aussi le modèle `gpt-6-luna` ; il n’est pas sélectionné ni testé dans cette livraison. Changer de modèle ne règle pas un solde épuisé.

## Apparence et accès vocal

Un bouton soleil/lune en haut de l’interface permet de choisir un thème clair ou sombre, conservé sur l’appareil. Par défaut, le thème suit le système. Les formulaires, listes, vues du calendrier et fenêtres de l’assistant utilisent le même thème. Les couleurs des événements sont adaptées au contraste du thème sombre sans modifier leurs catégories.

L’assistant vocal est mis en avant au-dessus du calendrier. « Parler à Tempo » ouvre l’assistant et démarre la dictée après l’autorisation du navigateur. Le bouton vocal reste accessible dans la barre mobile. « Écrire plutôt » permet d’ouvrir la conversation sans activer le microphone. Fermer le panneau interrompt la capture et abandonne l’enregistrement en cours.

La vitrine publique dispose du même réglage d’apparence, via un petit script local qui ne fait aucun appel réseau. Le choix est mémorisé séparément sur chaque domaine.

## Transition SaaS (2 octobre 2026)
Le cahier des charges complet est conservé dans `docs/saas/CAHIER-DES-CHARGES.md`. Une première intégration des comptes Supabase et une migration PostgreSQL préparatoire sont ajoutées. Les comptes sont désactivés tant que le projet Supabase n'est pas configuré. Le stockage réel demeure D1. Voir `docs/saas/ACTIVATION.md` pour les vérifications nécessaires et les modules restant à réaliser.
