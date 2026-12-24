# Tempo Pro · Mail & Documents

## Décision produit du 3 octobre 2026

Le prompt initial plaçait « Tempo Mail & Documents » dans Premium (sections 13 à 20). La demande explicite du 3 octobre le réserve à **Pro, 14,99 €/mois ou 149,99 €/an**. Cette décision remplace la différenciation précédente « automatisations avancées ». Aucun forfait gratuit permanent ; essai commercial de sept jours avec carte, à raccorder à Stripe.

## Ajouté dans l’application

- Navigation Documents et interface claire/sombre adaptée au mobile.
- Import réel de fichiers RFC822 `.eml`, maximum 20 fichiers par sélection, 8 Mo par fichier, sans exemples injectés dans les données utilisateur.
- Analyse des e-mails, extraction des pièces jointes, classement administratif/financier par règles et détection du montant, de l’échéance et du numéro de facture. Pas d’OCR/PDF text extraction, ni d’analyse par modèle IA : le contenu n’est pas transmis à OpenAI.
- Recherche, filtres Tous/Administratif/Finances/Factures/À traiter/Récents ; tri date/montant/organisme/catégorie ; correction manuelle ; marquage traité ; suppression.
- Demandes documentaires courantes à l’assistant, écrit ou dicté. Recherche dans l’index avant toute messagerie. Les montants détectés ne sont pas une preuve de paiement. Interprétation des dates relative à UTC pour la recherche.
- Préparation d’une tâche dans le calendrier personnel (trois jours avant l’échéance à 9 h), à valider dans le formulaire existant. Notifications uniquement avec l’application ouverte, comme le calendrier actuel.
- Adaptateurs Gmail et Microsoft Graph : OAuth avec PKCE, état lié au compte/expirant/à usage unique, autorisations lecture seule, refresh tokens chiffrés AES-GCM avec contexte utilisateur ; plusieurs boîtes, suspension/déconnexion, scan 3/6/12/36 mois ou depuis 1980.
- Synchronisation par pages de dix messages : borne de scan et curseur persistants, reprise après erreur, verrou par boîte. Bouton de récupération et progression lorsque l’application est ouverte. **Pas encore de synchronisation automatique quotidienne ni de travail autonome après fermeture du navigateur.**
- Métadonnées dans la base D1 actuelle, pièces jointes privées dans R2. Aucun accès accordé par les calendriers partagés. Déduplication `(user_id, mailbox_id, provider_message_id)` et blobs `(user_id, SHA-256)`. Les imports sont identifiés par le Message-ID RFC822 quand il existe, sinon par SHA-256 du fichier `.eml`. Les mêmes pièces jointes ne sont stockées qu’une fois par utilisateur. Un verrou de stockage par utilisateur empêche une suppression de fichier de concurrencer son import.
- Suppression des contenus et pièces jointes devenues non référencées ; maintien d’un identifiant minimal de suppression pour éviter la réimportation. Déconnecter une boîte supprime les tokens stockés dans Tempo et conserve les documents ; l’utilisateur peut aussi révoquer Tempo chez son fournisseur.
- Droits Pro contrôlés côté serveur, fermés par défaut. `plan_entitlements` est réservé à la future intégration Stripe, jamais rempli par les préférences utilisateur ou les métadonnées Supabase. Aperçu de test réservé au propriétaire privé via `TEMPO_PRO_PILOT_USER_ID` : aucun débit et aucune offre gratuite publique.

## Activation restant à faire

Les boutons de connexion restent désactivés si leurs paramètres serveur sont absents. Ils ne prétendent pas qu’une boîte est connectée.

1. Enregistrer une application OAuth Google (activer Gmail API) et une application Microsoft Entra (comptes personnels et organisations) ; configurer les écrans de consentement.
2. Déclarer exactement ces redirections :
   - `https://tempo-calendrier-augustin.gcardon.chatgpt.site/api/mail/callback/gmail`
   - `https://tempo-calendrier-augustin.gcardon.chatgpt.site/api/mail/callback/outlook`
3. Configurer en secrets serveur `GMAIL_CLIENT_SECRET`, `OUTLOOK_CLIENT_SECRET`, `MAIL_TOKEN_KEY` (32 octets aléatoires base64), avec les IDs clients et `TEMPO_SITE_ORIGIN` comme variables.
4. Autorisations : Gmail `https://www.googleapis.com/auth/gmail.readonly` ; Microsoft `offline_access`, `Mail.Read`, `User.Read`. Tester les consentements et les syncs avec de vraies boîtes autorisées. Gmail readonly est une autorisation restreinte ; validation du fournisseur nécessaire avant ouverture grand public.
5. Raccorder Checkout et les webhooks Stripe signés à `plan_entitlements` : rattachement client utilisateur fiable, droits Pro/essai, renouvellement, expiration/annulation et impayés. **Aucun droit payant n’est encore activé par un achat Stripe.**
6. Migrer ultérieurement le stockage vers Supabase seulement après application et test du schéma/RLS. Ce module suit le stockage existant de Tempo et ne prétend pas être déjà migré.

Documentation des fournisseurs : [Gmail scopes](https://developers.google.com/workspace/gmail/api/auth/scopes), [Google OAuth](https://developers.google.com/identity/protocols/oauth2/web-server), [Microsoft OAuth](https://learn.microsoft.com/en-us/entra/identity-platform/v2-oauth2-auth-code-flow), [Microsoft Graph messages](https://learn.microsoft.com/en-us/graph/api/user-list-messages?view=graph-rest-1.0).

## Vérification

`npm run check`, `npm test`, `node tests/mail-api.mjs` (serveur local et nouvelle migration locale), `node tests/api.mjs`.

Les tests Documents vérifient import MIME avec PDF, montant/échéance/catégorie, répétition sans doublon, téléchargement privé, correction, recherche documentaire, suppression sans réapparition, refus hors Pro, refus sans session et séparation entre comptes. Les connexions OAuth et la synchronisation réelle restent à tester une fois les applications fournisseurs configurées.
