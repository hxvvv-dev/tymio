# Tempo — votre temps, simplement

Calendrier personnel et partagé avec tâches, assistant écrit/vocal et installation comme application web sur iPhone, Android, Mac et Windows.

## Utiliser Tempo

Sur ce Mac, double-cliquez sur **Lancer Tempo.command**, puis ouvrez **http://127.0.0.1:5173**. Gardez la fenêtre Terminal ouverte. Le bouton de connexion utilise un compte fictif de développement local. N’exposez pas ce serveur de développement sur Internet.

Sur le site publié, la connexion ChatGPT identifie chaque utilisateur. Les données des calendriers personnels restent privées. Le guide **/installer** explique l’ajout à l’écran d’accueil, au Dock ou comme application Chrome/Edge. La synchronisation entre appareils concerne le site en ligne, pas la base locale de développement.

La clé IA est enregistrée localement. Le premier test a signalé des crédits API épuisés. L’application propose un mode commandes simples clairement identifié. L’IA en ligne nécessite aussi un secret de production ; ne copiez jamais la clé dans Git ou dans une conversation.

## Fonctions et état réel

Consultez **docs/ETAT-DU-PROJET.md** pour les fonctions réalisées, les vérifications et les limites. En particulier : rappels seulement lorsque Tempo est ouvert, pas encore de distribution App Store/Google Play, ni de connecteur Google/Apple/Outlook.

## Développer

Node.js 22.13 ou plus récent et npm. Le projet utilise React, Vinext/Vite, TypeScript, Radix/shadcn, un Worker Cloudflare et D1 avec Drizzle. Sites gère l’hébergement, la connexion et les ressources de production.

```sh
npm run install:ci
npm run dev -- --port 5173 --hostname 127.0.0.1
npm run check
npm test
npm run test:api
npm run test:groups
npm run build
```

Les tests API nécessitent le serveur local démarré et les migrations appliquées. Ils créent puis retirent leurs données de test. Les tests ne contactent pas OpenAI.

Sur une nouvelle copie du projet, créez d’abord la configuration de build avec `npm run build`, puis appliquez chaque migration une seule fois :

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_smart_sage.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0001_zippy_roland_deschain.sql
```

Ces deux migrations sont déjà appliquées dans le dossier livré. Ne les rejouez pas sur cette base. Les migrations de production sont gérées par Sites lors de la publication.

## Organisation

- `app/` : pages, style et API authentifiées.
- `components/` : calendrier, éditeur, assistant, groupes et réglages.
- `lib/` : dates/fuseaux, récurrences, disponibilité, export et logique serveur.
- `db/` et `drizzle/` : schéma et migrations.
- `public/` : manifeste d’application, icônes et mode hors connexion.
- `tests/` : tests du calendrier, des routes API et des droits des groupes.
- `docs/` : état de la livraison et prochaines étapes.
- `work/` : résultats locaux et captures, exclus de Git et de l’hébergement.

`.env.local`, `.wrangler/`, `node_modules/`, les caches et les archives ne doivent pas être partagés avec le code. `.env.example` ne contient aucune valeur secrète.

## Assistant

Exemples en mode simple : « Ajoute dentiste demain à 15h pendant 45 minutes », « Mon programme demain », « Décale-le demain à 16h », « Trouve un créneau de 30 minutes ».

L’intégration OpenAI utilise Responses avec un schéma de propositions validé par le serveur et `store:false`. Le modèle par défaut est `gpt-5-mini`; `OPENAI_MODEL` permet un changement explicite. Le service de transcription utilise `gpt-4o-mini-transcribe`. Aucune proposition ne contourne les droits du calendrier ou la vérification des versions.

Les appels sont limités par jour pour cette version pilote. Les crédits et budgets se règlent dans [la facturation API](https://platform.openai.com/settings/organization/billing) et [les limites du projet](https://platform.openai.com/settings/organization/limits).

## Hébergement

Le projet Sites existant est déclaré dans `.openai/hosting.json`. Réutilisez son identifiant ; ne créez pas un second site. Publiez via le workflow Sites, qui pousse la source exacte et prépare l’archive. Configurez les secrets de production dans Sites, jamais dans le manifeste d’hébergement.

La page `/decouvrir` est indexable lorsque le site est public ; les pages de calendrier sont `noindex` et les API exigent une connexion. La présence dans les résultats de recherche dépend ensuite de l’indexation du moteur.
