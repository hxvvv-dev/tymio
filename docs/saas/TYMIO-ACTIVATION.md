# Tymio — activation et état vérifié, mise à jour du 9 octobre 2026

Le cahier des charges Tymio remplace les anciennes décisions commerciales Tempo. L’application demeure un pilote privé. La vitrine est publique ; elle annonce explicitement que les inscriptions et souscriptions ne sont pas ouvertes.

## ✅ Opérationnel et conservé

Calendrier, tâches, groupes, rôles, conflits, historique, récurrences, fuseaux, export ICS, thèmes, commandes simples, import EML, pièces jointes privées, classement et recherche documentaire, anti-doublons. La nouvelle version applique Tymio et Tymio AI aux écrans, manifest, titres et textes. Les noms techniques/URL historiques et identifiants existants restent compatibles.

Supabase : schéma `tymio_*` installé dans le projet `iorigzghwlarjqtwlepe`, politiques RLS et RPC transactionnelles, stockage privé préparé. Tests avec deux utilisateurs fictifs dans une transaction annulée : lecture personnelle, refus de lecture/suppression entre comptes, versions concurrentes, refus d’auto-attribution Premium et session révoquée. Aucun compte fictif conservé. Les quatre informations RLS sans politique concernent volontairement des tables privées inaccessibles aux clients ; aucun avertissement de sécurité restant après durcissement de la fonction système.

## Code terminé mais activation ou recette externe requise

- Offre gratuite permanente depuis le 21 octobre : calendriers personnels et partagés. Premium 8,99 €/mois ou 89,99 €/an ; Pro 14,99 €/mois ou 149,99 €/an. Essai initial de 7 jours pour les offres payantes, carte requise, un seul essai par compte Stripe. Calculateur Entreprise disponible ; facturation collective et licences à implémenter.
- Checkout et portail serveur ; webhook signé sur le corps brut, fenêtre anti-rejeu, événements idempotents, relecture de l’état Stripe actuel pour les événements désordonnés. Droits stockés côté serveur, jamais déduits de l’URL de retour.
- Gmail/Outlook : OAuth, PKCE, jetons chiffrés, plusieurs boîtes, scan 3/6/12/24 mois ou personnalisé/complet, reprise persistante, déduplication des messages ignorés et synchronisation incrémentale. Un travail automatique traite une boîte à la fois ; reprise des scans à la minute, synchronisation courante au plus toutes les 15 minutes. Les fournisseurs ne sont pas encore configurés réellement.
- Extraction locale du texte PDF vérifiée avec un vrai PDF. OCR de pièces jointes numérisées sur demande explicite, via OpenAI ; non validé avec le fournisseur réel.
- Tymio AI : modèles configurables, outils de lecture contrôlés et propositions calendrier vérifiées ; aucune mutation directe du modèle. La recherche documentaire courante conserve une réponse locale sans coût IA.
- Push/PWA et e-mail : consentement, abonnement navigateur privé, contrôles anti-SSRF, calcul des échéances, tentatives bornées et endpoint de planification. Le moteur serveur est actif chaque minute ; test HTTP réel réussi sans envoi. La réception push sur appareil et les e-mails restent à valider après consentement/configuration.
- Suppression : confirmation explicite, vérification abonnement clôturé, retrait des pièces jointes et données D1, suppression Auth et cascade PostgreSQL. Fonction désactivée sans clé serveur ; recette complète sur compte jetable encore nécessaire.
- Administration : accès par liste serveur, comptes/offres/essais/MRR/ARR/documents/stockage/boîtes/événements de facturation. Les statistiques non instrumentées restent « Indisponible », jamais zéro fictif. Aucun accès au contenu privé.

## ⚠️ Actions requises, une par une

Les valeurs secrètes doivent être saisies dans les variables **serveur** de l’hébergement Sites, jamais dans le chat, Git, `NEXT_PUBLIC_*`, ou `.openai/hosting.json`. Après chaque changement de variables Sites, redéployer la version enregistrée pour appliquer la nouvelle révision. `.env.local` est réservé aux tests locaux.

### 1. Compte propriétaire et domaine final

Créer un compte Tymio de test via Supabase Auth après préparation du service d’e-mail. Choisir le domaine final contrôlé par l’éditeur. Les URL historiques actuelles restent en place pour ne pas casser les liens et OAuth ; aucune acquisition de domaine n’a été effectuée.

Avant bascule du pilote, prouver la possession des deux identités (compte pilote et compte Supabase), sauvegarder D1/R2, établir le lien dans `tymio_private.legacy_identity_links`, importer dans une transaction, comparer nombres et empreintes. Ne jamais remplacer les IDs ou fusionner deux comptes sur la seule égalité d’un e-mail. L’import complet du pilote et le basculement des métadonnées Documents/Stripe vers PostgreSQL restent à réaliser. Aucun effacement D1 n’est autorisé implicitement.

### 2. Supabase et envoi des e-mails de compte

Dans [le projet Supabase](https://supabase.com/dashboard/project/iorigzghwlarjqtwlepe), Settings → API Keys : récupérer une **clé serveur secrète** et la stocker comme `SUPABASE_SECRET_KEY` dans Sites. L’URL et la clé publiable sont déjà présentes. Ne jamais exposer la clé serveur au navigateur.

Authentication → URL Configuration : site final + `/auth/callback` et lien de récupération `/auth/callback?next=/connexion?mode=password`. Authentication → Email : configurer un expéditeur/domaine vérifié et un fournisseur SMTP pour confirmations et mots de passe. Il n’est pas nécessaire de posséder son propre serveur SMTP : un prestataire transactionnel peut fournir ces identifiants. Les rappels facultatifs utilisent séparément l’API Resend prévue dans le code.

Google/Apple : configurer chaque fournisseur dans Authentication → Providers avec les identifiants créés chez le fournisseur, et l’URL de retour Supabase affichée par son tableau de bord. Puis activer `SUPABASE_GOOGLE_ENABLED` / `SUPABASE_APPLE_ENABLED`. Ces connexions au **compte** sont distinctes des connexions de **messageries** ci-dessous.

Après migration et recette du compte propriétaire seulement : `TYMIO_AUTH_PROVIDER=supabase`, `TYMIO_DATA_PROVIDER=supabase`. Laisser ces valeurs absentes pendant le pilote. Ne pas mettre l’application publique avant validation.

### 3. Stripe : sandbox d’abord

Dans [Stripe](https://dashboard.stripe.com), sélectionner le **sandbox**, puis Developers/Workbench → API keys : clé test vers `STRIPE_SECRET_KEY`. Catalogue → Premium : créer/identifier les prix récurrents de test 8,99 € mensuel et 89,99 € annuel ; renseigner leurs `price_…` dans `STRIPE_PRICE_PREMIUM_MONTHLY` et `STRIPE_PRICE_PREMIUM_ANNUAL`. Ne jamais mélanger prix live et clé test.

Workbench → Webhooks → créer une destination pour `/api/billing/webhook`, version `2025-06-30.basil`, événements Checkout completed/async_payment_succeeded, customer.subscription created/updated/deleted/paused/resumed, invoice paid/payment_failed/payment_action_required/marked_uncollectible, charge.refunded. Copier son secret de signature `whsec_…` dans `STRIPE_WEBHOOK_SECRET`. Activer `TYMIO_BILLING_ENABLED=true` uniquement lorsque les réglages sont présents. Garder `TYMIO_COMMERCIAL_OPEN=false` pour les tests.

**Blocage d’hébergement à résoudre avant les tests externes :** Stripe exige une URL HTTPS publiquement joignable. L’application Sites privée est protégée avant l’arrivée du webhook. Utiliser d’abord la CLI Stripe vers le serveur local, ou préparer une entrée webhook publique protégée par signature. Ne pas rendre toute l’application publique uniquement pour contourner cela. [Documentation Stripe](https://docs.stripe.com/webhooks).

Portail client Stripe : activer factures, mise à jour de carte, annulation, et changement mensuel/annuel entre les prix Premium. Les remboursements se traitent dans Stripe ; **rembourser ne résilie pas automatiquement un abonnement**. Le code relit l’état actuel de celui-ci.

Après recette sandbox réussie : remplacer par les clés/prix live correspondants, valider le nouveau webhook live, puis seulement `TYMIO_COMMERCIAL_OPEN=true`. Les anciens Payment Links ne créent pas automatiquement le lien avec un compte Tymio et ne doivent pas servir de parcours d’abonnement SaaS.

### 4. Gmail

[Google Cloud Console](https://console.cloud.google.com/) → projet → activer Gmail API → Google Auth Platform : identité Tymio, consentement externe, domaine et politique de confidentialité ; créer un client OAuth **Web**.

Retour autorisé actuel : `https://tempo-calendrier-augustin.gcardon.chatgpt.site/api/mail/callback/gmail`. Reporter ID et secret dans `GMAIL_CLIENT_ID` / `GMAIL_CLIENT_SECRET`. Le code demande `https://www.googleapis.com/auth/gmail.readonly` et ne demande pas le mot de passe Gmail. Ajouter le compte de test à l’audience de test.

Cette portée est restreinte : prévoir la validation Google et, selon le traitement côté serveur, son évaluation de sécurité avant diffusion générale. [Portées Gmail officielles](https://developers.google.com/workspace/gmail/api/auth/scopes).

### 5. Outlook / Microsoft 365

[Microsoft Entra](https://entra.microsoft.com/) → App registrations → nouvelle application, comptes Microsoft personnels et organisations selon l’audience souhaitée → plateforme Web. Retour actuel : `https://tempo-calendrier-augustin.gcardon.chatgpt.site/api/mail/callback/outlook`.

Permissions déléguées minimales du code : `Mail.Read`, `User.Read`, `offline_access`. Copier Application (client) ID dans `OUTLOOK_CLIENT_ID`, puis la **valeur** du secret client dans `OUTLOOK_CLIENT_SECRET`. Certaines organisations exigent l’accord de leur administrateur. Tester avec une boîte consentante ; aucune connexion réelle n’a été simulée.

### 6. Chiffrement des messageries

`MAIL_TOKEN_KEY` a été générée cryptographiquement et enregistrée comme secret serveur dans Sites. Aucune valeur n’est présente dans le code ou ce document. Garder une sauvegarde sécurisée. Ne pas changer cette clé après connexion des boîtes sans procédure de rechiffrement, sous peine de rendre leurs jetons illisibles. `TYMIO_SITE_ORIGIN` doit être l’origine HTTPS exacte sans slash final.

### 7. OpenAI

Dans [OpenAI Platform](https://platform.openai.com/), vérifier le projet, ses crédits et son plafond de dépenses, puis utiliser une clé de projet autorisée dans `OPENAI_API_KEY` via saisie sécurisée. La clé locale antérieure avait des crédits épuisés et n’est pas installée en production.

`AI_DEFAULT_MODEL` sélectionne le modèle économique (repli actuel `gpt-5-mini`), `AI_ADVANCED_MODEL` le modèle plus performant autorisé dans le projet ; `OPENAI_MODEL` reste compatible. Tester ensuite une proposition calendrier, la transcription et un document fictif scanné. Ne pas présenter la simple présence d’une clé comme une preuve de disponibilité du service.

### 8. Notifications et planificateur

La paire VAPID et son origine HTTPS sont configurées côté serveur : `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`. Pour e-mails facultatifs : [Resend](https://resend.com/docs/send-with-nodejs), domaine vérifié, clé `RESEND_API_KEY` et expéditeur `TYMIO_EMAIL_FROM`.

Le secret `TYMIO_JOB_TOKEN` est configuré. L’endpoint commun **POST** `/api/jobs/run` orchestre les rappels et les synchronisations e-mail ; il exige `Authorization: Bearer <secret>`. Pour un Site privé, l’appel doit aussi franchir l’authentification Sites via son accès de service pris en charge. Ne jamais mettre de jetons dans une URL ou un prompt d’automatisation. Supabase `pg_cron` et `pg_net` sont installés. La fonction privée `tymio_private.dispatch_jobs()` utilise Vault ; elle est interdite aux rôles anon/authenticated. La tâche `tymio-background-jobs` est active chaque minute. Test du 4 octobre : HTTP 200 avec compteurs à zéro ; secret incorrect refusé par HTTP 401. Les secrets de tâche et d’accès au Site privé sont stockés dans Vault, jamais dans la commande Cron. En mode PostgreSQL, la clé Supabase serveur est requise pour lire les seuls calendriers des destinataires consentants.

`TYMIO_SCHEDULER_ENABLED=true` est publié en production. Pour suspendre le moteur, désactiver la tâche Supabase Cron et cette variable serveur puis redéployer. Un retour à vide valide le moteur, mais pas la réception réelle sur téléphone. Les envois possèdent une clé de déduplication et des reprises bornées ; une interruption après acceptation d’un push mais avant son accusé local peut entraîner une nouvelle tentative. La balise de notification limite les doublons visibles. Les e-mails utilisent aussi la clé d’idempotence du fournisseur.

### 9. Informations éditeur et recette finale

Fournir raison sociale, coordonnées de contact, domaine final, politique de conservation et conditions commerciales pour compléter les mentions et CGU/CGV. La présente version ne revendique pas une certification RGPD.

Sur comptes jetables : inscription et confirmation réelle, connexion après fermeture, deux comptes isolés, Checkout sandbox → webhook → Premium, échec/rétablissement/résiliation, Gmail et Outlook → deux synchronisations sans doublon, IA/OCR, push application fermée, suppression complète et révocation des sessions. Tester physiquement microphone, Safari/iPhone, Android, Windows/Edge et macOS. Aucun de ces tests matériels n’est déclaré réussi par simple compilation.

## ❌ Non encore opérationnel commercialement

Inscriptions publiques, paiement réel lié au compte, OAuth Gmail/Outlook réel, IA/OCR fournisseur en production, rappels serveur envoyés, suppression de compte validée de bout en bout, migration complète du pilote, récupération e-mail automatique avec un fournisseur réel, certains indicateurs admin et conformité documentaire finale. **Ne pas ouvrir commercialement tant que ces points et la recette ne sont pas validés.**

## Décision commerciale du 7 octobre 2026

La décision du 21 octobre remplace les anciennes consignes : `free` correspond désormais aux calendriers personnels et partagés gratuits. Les fonctions IA, tâches, documents et notes dictées nécessitent une offre payante ou le compte pilote désigné. Premium et Pro sont affichés et conservent 7 jours d’essai initial. Voir OFFRES-2026-10-21.md pour les tranches Entreprise et les limites de mise en service.

Le contrôle serveur refuse les routes métier sans essai/abonnement valide dès activation des comptes Supabase ou de l’ouverture commerciale. Facturation et compte restent accessibles. Le pilote Sites privé continue pendant la préparation. Les tests simulés vérifient expiration, impayés, premier essai et réabonnement sans nouvel essai ; aucun paiement réel n’a été effectué.

Ne pas encore activer les données Supabase : groupes, invitations ciblées/révocables, inbox, professionnel, attributions, liste du jour et droits d’abonnement RPC/RLS sont maintenant portés et testés (8 octobre). Le serveur sait synchroniser les droits Stripe vers PostgreSQL, avec reprise sur erreur, mais ce chemin reste à valider avec un vrai webhook Stripe sandbox.

Le portage des métadonnées Documents est réalisé le 9 octobre : import, lecture, classement/OCR, suppression et liste du jour utilisent PostgreSQL en mode Supabase. Les fichiers restent volontairement dans R2 privé, servis après vérification du propriétaire. Les anciennes données du pilote ne sont pas transférées automatiquement : leur migration et une recette avec une vraie session Supabase restent bloquantes avant activation de `TYMIO_DATA_PROVIDER=supabase`. Les préférences de notifications, journaux Stripe et travaux OAuth utilisent encore D1 ; ce stockage doit rester attaché même après le portage métier.

Inventaire de l’hébergement au 7 octobre : absence de STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, prix Stripe, SUPABASE_SECRET_KEY, identifiants Gmail/Outlook, OPENAI_API_KEY et service d’e-mails. Présence des clés publiques Supabase, chiffrement messageries, VAPID et moteur de tâches. Domaine non acheté, confirmé par l’utilisateur.


## Validation du 8 octobre

Les migrations groupes/journée, planificateur et contrôle de version sont appliquées dans Supabase. Les tests utilisent des utilisateurs fictifs sous transaction annulée et n’envoient aucun e-mail. Le compte pilote n’a pas été migré. Voir [le rapport de vérification](TYMIO-VERIFICATION-2026-10-08.md). Les preuves automatisées ne constituent pas une recette avec les fournisseurs réels ou sur téléphone.


## Validation du 9 octobre

Documents : tests SQL avec deux comptes fictifs annulés, import atomique, doublons par boîte/message, droits des fichiers, suppression visible dans la liste du jour et expiration. Tests locaux réussis pour l’import MIME/PDF, le classement, la correction, la recherche et la suppression. Reprise de suppression et nettoyage de l’espace de fichiers testés avec stockage simulé. Aucun service OCR/Gmail/Outlook réel appelé. Voir [le rapport](TYMIO-VERIFICATION-2026-10-09.md).
