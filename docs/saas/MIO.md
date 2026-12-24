# Mio — composant et vérification

Mio est le nom de la mascotte et de l’assistant. Le nom de l’application, les identifiants, données, tarifs et droits existants sont conservés. Le composant reprend la référence fournie : microphone bleu, écran bleu nuit, expressions cyan en pixel art, fond transparent. Aucun GIF ni bibliothèque d’animation supplémentaire.

## Fichiers

- `components/mio-avatar.tsx` : dessin SVG partagé, six expressions.
- `components/mio-assistant.tsx` : mascotte fixe et conversation compacte, connexion aux routes existantes.
- `lib/mio-voice.ts` : capture, analyse RMS, dictée et lecture.
- `public/mio/*.svg` : six illustrations transparentes exportées ; régénérer avec `node scripts/generate-mio-assets.mjs`.
- `tests/mio-voice.mjs` : tests des niveaux et du cycle de vie avec médias simulés.

## API React

```tsx
const mio = useRef<MioHandle>(null);
<MioAssistant ref={mio} open={open} onOpen={() => setOpen(true)}
  onClose={() => setOpen(false)} state={state} onApply={apply}
  onEdit={edit} />
mio.current?.startListening(); // seulement sur geste utilisateur
mio.current?.stop(); // libère le micro, annule requête et parole
mio.current?.setState('thinking'); // pilotage graphique externe
mio.current?.setVoiceLevel(0.6); // 0–1, intégration audio externe
```

Les méthodes graphiques n’ouvrent pas le micro et n’exécutent aucune action calendrier. Les six états : idle, hover, activating, listening, thinking, speaking.

## Fonctionnement réel

Clic → demande de permission microphone → capture et analyse RMS par Web Audio → dictée navigateur (ou MediaRecorder et transcription serveur si configurée) → route `/api/assistant` → propositions existantes → lecture si activée. Aucune modification de calendrier sur la seule animation. Les propositions gardent les contrôles de droits, conflits et validation existants.

La capture dure au maximum 60 secondes. Fermer, arrêter, quitter l’onglet ou démonter le composant libère les pistes et le contexte audio, annule la transcription et empêche les réponses tardives d’être affichées/appliquées. La saisie reste disponible en cas de refus/incompatibilité du micro. Les animations respectent `prefers-reduced-motion`.

**Limite audio explicite :** le microphone fournit un vrai niveau audio. La voix actuelle utilise `speechSynthesis`, qui n’expose pas ses échantillons à un AnalyserNode. Mio synchronise la réponse sur `onstart`, `onboundary`, `onend` et `onerror` ; les impulsions de mots ne sont pas une mesure de volume. Les navigateurs ne fournissant pas `boundary` conservent une animation discrète pendant la lecture. Une future voix fournie sous forme de flux audio pourra piloter `setVoiceLevel` à partir de son propre AnalyserNode.

Références : [Web Audio et MediaStream](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/createMediaStreamSource), [événements de mots de la synthèse](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisUtterance/boundary_event), [dictée et compatibilité](https://developer.mozilla.org/en-US/docs/Web/API/SpeechRecognition/start).

## Recette

Tests simulés : niveaux silence/voix, dictée et réponse, refus du micro, annulation avant permission, arrêt et navigateurs incompatibles. La recette physique microphone/haut-parleur et iPhone/Android reste à faire avec l’utilisateur ; elle n’est pas remplacée par ces tests. Les services IA avancée/transcription de secours restent dépendants des accès indiqués dans le pense-bête.

Vérification Chrome : demande « Mon programme demain » exécutée sur le calendrier local, réponse reçue ; fenêtre compacte en clair/sombre, vue 390 × 844, fermeture et réouverture vérifiées. TypeScript et tests unitaires passent.
