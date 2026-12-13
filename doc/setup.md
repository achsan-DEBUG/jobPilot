# Installation et démarrage

## Prérequis

- [Node.js 24](https://nodejs.org/) et npm. Node.js 24 est utilisé par la CI.
- Un navigateur web.
- Les fichiers du projet, obtenus par clonage ou depuis une archive source.

SQLite est fourni par les dépendances du projet : aucune installation séparée n'est nécessaire.
[Ollama](ollama.md) est nécessaire uniquement pour l'analyse IA ; [Tampermonkey](tampermonkey.md)
est facultatif pour capturer des offres.

## Installation

Dans PowerShell, depuis le dossier du projet :

```powershell
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run setup
```

Si `.env.local` existe déjà, conservez-le au lieu de le remplacer. `npm run setup` applique les
migrations Prisma et génère le client. Sauvegardez une base existante avant toute migration.

Dans `.env.local`, remplacez la valeur d'exemple de `JOBPILOT_TOKEN` par un secret personnel si vous
utilisez le script navigateur. Ne partagez pas ce fichier. Consultez les guides [Ollama](ollama.md)
et [Gemini](gemini.md) pour l'état et la configuration des moteurs IA.

## Configuration avancée

Les variables de `.env.local`, proposées dans [`.env.example`](../.env.example), sont :

- `LOG_LEVEL` : niveau des journaux serveur (`ERROR`, `WARN`, `INFO`, `DEBUG` ou `TRACE`). Par
  défaut : `INFO`. Une valeur invalide provoque une erreur. Réservez `TRACE` aux diagnostics
  temporaires : il peut exposer des prompts, des réponses IA et des données personnelles.
- `OLLAMA_MODEL` : nom exact du modèle local installé, utilisé pour l'analyse des offres. Par défaut
  : `qwen3.5:9b`. Consultez le guide [Ollama](ollama.md) pour le choix du modèle.
- `OLLAMA_BASE_URL` : présente dans le fichier d'exemple mais non utilisée actuellement.
  L'application contacte toujours Ollama à `http://localhost:11434`.
- `JOBPILOT_TOKEN` : secret partagé avec le script navigateur pour enregistrer des offres via l'API.
  Le script doit envoyer la même valeur dans l'en-tête `x-jobpilot-token` ; un jeton absent ou
  incorrect entraîne une réponse `401`. Remplacez la valeur d'exemple par un secret personnel.
- `GEMINI_API_KEY` : clé d'API Google nécessaire aux appels du module Gemini. Gardez-la
  confidentielle.
- `GEMINI_MODEL` : modèle demandé par le module Gemini. Par défaut : `gemini-3.5-flash-lite`.
- `GEMINI_ENVOI` : seule la valeur exacte `oui` autorise les appels du module Gemini. Toute autre
  valeur, ou son absence, les bloque ; `non` est la valeur proposée dans l'exemple. Cette variable
  ne désactive pas les appels Ollama.

Les trois variables Gemini ne changent pas le moteur actuel : le parcours d'analyse utilise
uniquement Ollama. Consultez le guide [Gemini](gemini.md) pour les limites et la confidentialité. Ne
partagez ni ne versionnez `.env.local`. Redémarrez le serveur après toute modification.

## Démarrage

Pour le développement :

```powershell
npm run dev
```

Pour compiler puis démarrer en mode production :

```powershell
npm run build
npx next start --hostname 127.0.0.1
```

Ouvrez <http://127.0.0.1:3000>. Arrêtez le serveur avec `Ctrl+C`. Après modification de
`.env.local`, redémarrez-le.
