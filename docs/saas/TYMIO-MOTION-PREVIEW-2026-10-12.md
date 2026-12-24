# Accueil : relief, vidéo et aperçu produit

- Scène d’accueil en perspective CSS : mouvement au pointeur réparti entre calendrier, demande vocale, Mio et décoration. Lumière suivant le pointeur, retour au repos, flèches clavier et Échap.
- Pause des animations et réduction des mouvements respectées ; interaction au pointeur désactivée pour les appareils tactiles.
- Bloc final reconstruit : invitation à créer un compte, essai de 7 jours, constellation bleue autour de Mio, anneaux et cartes flottantes. Mentions de disponibilité du pilote conservées.
- Lecteur promotionnel agrandi et remis droit ; titre à apparition progressive, flèche SVG dessinée et animée. Film existant de 42 secondes, transcription et sous-titres conservés.
- Remplacement de l’ancienne maquette par un aperçu utilisant CalendarView, MioHero et ItemList. Onglets Calendrier/Tâches/Groupes, navigation et vues du calendrier, tâches cochables. Données fictives en mémoire uniquement ; aucune requête métier ou autorisation microphone.
- Styles limités à la page marketing et à son aperçu.

Validation : TypeScript, compilation et contrôle des secrets avant publication ; essais navigateur à 1440 px et 390 px, thèmes clair/sombre, déformation 3D au curseur et recentrage, arrêt des animations, vidéo, onglets, calendrier Jour/3 jours et tâche cochée. Aucun débordement horizontal ni erreur console observé.
