# Accueil produit et film Tymio — 11 octobre 2026

## Livrables

- Page `/decouvrir` centrée sur le calendrier Tymio et Mio, agent vocal.
- Accès explicites à `/connexion` et `/connexion?mode=signup`, en haut de page, dans le premier écran et en fin de parcours.
- Démonstration interactive conservée plus bas pour explorer calendrier, tâches et groupes.
- Film motion design 2D original : `public/media/tymio-presentation.mp4`.
- 42 secondes, 1280 × 720, 30 images/s, H.264 et AAC, lecture progressive, environ 2,4 Mo.
- Narration française synthétique locale (voix système Thomas), sous-titres français WebVTT, transcription et affiche.
- Lecteur déclenché au clic : aucune lecture automatique avec son. Contrôles natifs, téléchargement et présentation textuelle.

## Séquences

1. Une journée, plusieurs choses à organiser.
2. Présentation de Tymio et de Mio.
3. Demande vocale, proposition puis confirmation d’un rendez-vous.
4. Calendrier, tâches et documents réunis.
5. Calendrier partagé et choix des accès.
6. Identité Tymio, invitation à découvrir l’espace et rappel de l’essai de 7 jours.

Les scènes sont illustratives. La vidéo met en avant des atouts concrets sans classement concurrentiel ni gains chiffrés non vérifiés. L’état de préparation des services est indiqué dans le film et la page. Aucun changement aux abonnements ou aux données réelles.

## Validation

- Vérification TypeScript réussie.
- Flux vidéo et audio vérifiés : 42 secondes, H.264 720p/30, AAC.
- Six images extraites inspectées : composition, accents, logo et texte lisibles.
- Lecture navigateur vérifiée sur ordinateur et viewport mobile 390 px : temps de lecture progresse, aucune erreur vidéo ; pause clavier fonctionnelle.
- Piste de sous-titres français présente dans le lecteur ; transcript disponible sans lecture.
- Mobile sans débordement horizontal, thèmes clair et sombre contrôlés.
- Le lien de création ouvre le mode inscription ; le message de préparation des comptes reste affiché lorsque le service n’est pas activé.

## Régénération

`scripts/promo/render.mjs` contient le scénario, les compositions SVG, les animations et l’assemblage. Il utilise `sharp`, `say` sur macOS et un exécutable FFmpeg fourni via `FFMPEG_PATH`. Dans cette réalisation, FFmpeg provient du paquet imageio-ffmpeg 0.6.0 installé uniquement dans `work/video-tools`, hors source déployée. Les intermédiaires sont dans `work/promo` ; seuls les médias finaux sont publiés.
