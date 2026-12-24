# Vérifications Tymio — 4 octobre 2026

- TypeScript : réussi.
- Build Vinext/Cloudflare : réussi.
- 14 tests de domaine/calendrier/documents : réussis.
- API calendrier : auth, origine, conflits, droits, versions, annulation, occurrence et persistance réussis.
- Groupes : invitations uniques, propriétaire/éditeur/lecteur, refus d’escalade réussis.
- Auth : activation inactive honnête, redirections externes refusées et compte privé réussis.
- Documents : import MIME avec vrai PDF, extraction locale du texte, classement, fichier privé, doublon/reprise après suppression, correction et recherche locale réussis. Premium accepté, Free refusé.
- Stripe : 5 tests de signature et états + intégration simulée SQLite/HTTP réussis. Aucun appel Stripe réel : checkout, essai, renouvellement, échec/reprise, annulation différée/finale, événements inversés, compte inconnu, mode incompatible, retry idempotent.
- Scan mail : historique, 24 mois, dates personnalisées et refus des dates invalides/futures réussis.
- Synchronisation e-mail : test isolé SQLite avec fournisseurs simulés ; reprise après interruption, fenêtre historique, isolement, reconnexion, déduplication des messages ignorés et reprise après erreur réussis. Aucun accès à une vraie messagerie.
- Rappels : 4 tests de sécurité endpoint push, échéance, tâche/fuseau et clés de déduplication réussis.
- Supabase : tests SQL réels avec fixtures transactionnelles annulées, isolation entre deux comptes, versions, droits et session révoquée réussis. Zéro utilisateur conservé.
- Advisor Supabase après durcissement : aucun WARN/ERROR de sécurité ; trois INFO attendues sur tables privées délibérément sans politique client.
- Planificateur Supabase → Site privé : HTTP 200 avec zéro envoi/boîte traitée ; secret invalide : HTTP 401. Tâche `tymio-background-jobs` active chaque minute. Cela ne valide pas la réception physique d’une notification.
- Clé locale absente du build vérifié ; secrets conservés hors Git.

Non validé : vrais secrets/services externes, paiement sandbox Stripe complet, OAuth réel, OCR OpenAI réel, envois push/e-mail, suppression complète d’un compte jetable, migration complète du pilote, microphone réel et installation sur appareils physiques. Les tests locaux ne prouvent pas ces points.
