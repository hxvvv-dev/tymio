# Mio et Documents Famille — vérification du 17 octobre 2026

## Changements

Mio transmet les derniers échanges et les brouillons non enregistrés au modèle. Les réponses courtes peuvent ajuster la date ou l’heure sans dupliquer une création. Les outils IA reçoivent les calendriers autorisés ; leurs propositions sont validées côté serveur, puis soumises aux règles d’autonomie existantes. Une clarification conserve le brouillon et l’annulation explicite d’un brouillon ne supprime pas un événement enregistré.

Le mode simple comprend davantage de formulations françaises : demandes polies, dates écrites, durées composées, horaire ajouté après une question. Les dates inconnues ou invalides entraînent une demande de précision. Un changement d’heure seul conserve la date. Une réunion ne nécessite plus à tort un calendrier professionnel. Les tâches scolaires utilisent la catégorie Famille ; une tâche sans date reste sans échéance.

Les disponibilités respectent maintenant la date demandée. Les résumés quotidiens distinguent tâches du jour/en retard, tâches futures et tâches non planifiées. Les pannes réseau, réponses incomplètes et crédits API épuisés déclenchent un repli explicite vers les commandes simples.

Documents reconnaît les catégories École, Famille et Activités des enfants. Les factures de cantine et assurances scolaires gardent leur catégorie financière/administrative tout en apparaissant dans Famille. Les anciens documents sans métadonnées familiales peuvent également y apparaître grâce à leur contenu. Les promotions restent exclues. Le tri repose sur des règles : il ne constitue pas une lecture sémantique exhaustive par IA.

Les échéances exigent une date complète et un contexte explicite de réponse/paiement. Une date de réunion ou de sortie seule n’est pas interprétée comme une échéance. Un rappel ouvre une tâche personnelle à vérifier : aucun e-mail n’est partagé automatiquement avec un groupe.

Une réanalyse manuelle permet de retrouver les anciens messages ignorés. Elle avance par pages, possède une reprise chiffrée liée à l’utilisateur et à la boîte, conserve les documents supprimés comme supprimés et ne change pas le checkpoint de synchronisation normale. L’arrêt est accessible dans le dialogue ; une reprise peut être abandonnée pour choisir une autre période.

## Vérifications

- `npm run check` : réussi.
- `npm test` : 58 tests réussis, dont conversation, validation de propositions, autorisations, outils, classement familial et reprise des analyses.
- Appels IA et Gmail/Outlook simulés dans les tests automatisés ; aucun fournisseur réel impliqué dans cette suite.
- Aperçu local : import de quatre e-mails fictifs, trois résultats Famille, deux résultats École, préparation d’une tâche privée avec l’échéance du 23 octobre plutôt que la sortie du 30 octobre. Aucun rendez-vous de recette enregistré.
- Affichage contrôlé sur ordinateur et à 390 px, sans débordement horizontal, thèmes clair et sombre.
- Conversation écrite locale : proposition à 15 h, demande de précision pour 25 h avec brouillon conservé, puis ajustement à 16 h avec un seul bouton de confirmation et annulation du brouillon sans écriture calendrier.
- Captures de recette dans `work/tymio-famille-desktop.png` et `work/tymio-famille-mobile.png`, avec données fictives seulement.

Les droits de recette et e-mails fictifs de la base locale sont temporaires et nettoyés après vérification. Aucune migration ni modification des données de production n’est nécessaire pour cette évolution.

## Connexions externes restant à activer

La clé OpenAI existante a été réutilisée conformément à la demande. Le service a répondu HTTP 429, `credit_balance_exhausted` / `insufficient_quota`. Le repli simple a aussi été observé dans l’interface. Une conversation IA réelle ne peut donc pas être validée tant que les crédits ne sont pas rétablis.

L’hébergement n’a pas encore de `OPENAI_API_KEY` configurée. La clé doit être installée dans les secrets du serveur avant activation en ligne, sans la copier dans le chat ni dans le code client.

Les identifiants OAuth Google et Microsoft sont absents de l’hébergement. Les connecteurs sont préparés, mais la récupération réelle des boîtes Gmail et Outlook ne peut pas fonctionner avant leur configuration et le consentement des comptes concernés. L’import `.eml` permet déjà de vérifier le classement.

Le site reste un pilote privé. Cette recette ne vaut pas validation de production des fournisseurs, du microphone sur chaque appareil, de Stripe ni d’une bascule vers Supabase.
