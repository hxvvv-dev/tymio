# Animations de la page Découvrir — 12 octobre 2026

- Zoom léger des grands titres selon leur position dans la fenêtre ; intensité réduite sur mobile.
- Apparition progressive des blocs synchronisée au défilement, sans rejouer les apparitions au retour.
- Flèche cyan agrandie au-dessus du lecteur, orientée vers la vidéo et accompagnée du texte « Le film, juste ici. ».
- Tracé SVG lié à la position de défilement ; progression maximale conservée pour la page montée. Aucun cycle infini de la flèche.
- Défilement natif conservé ; bouton de pause et préférence de réduction des animations respectés. Contenu visible sans JavaScript.
- Animation générique SiteMotion exclue de cette page pour éviter deux animations concurrentes sur les mêmes blocs ; comportement des autres pages conservé.

## Vérifications

- TypeScript : réussite.
- Navigateur bureau 1280 × 720 : progression de la flèche 0 → 0,629 → 1 ; retour en arrière conservant 1. Zoom des titres changeant avec la position.
- Pause : échelle 1 et flèche entièrement visible.
- Mobile 390 × 844 : flèche et lecteur visibles, aucune largeur excédentaire (scrollWidth 390).
- Aucune erreur console observée.
- Capture : work/tymio-scroll-video-2026-10-12.png.
