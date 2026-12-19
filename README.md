# JobPilot

JobPilot est une application locale pour suivre ses candidatures, gérer ses CV LaTeX et comparer une
offre à son CV avec Ollama.

## Démarrage rapide

Avec Node.js 26 et npm installés, depuis le dossier du projet dans PowerShell :

```powershell
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run setup
npm run dev
```

Ouvrez <http://127.0.0.1:3000>. Le fichier `.env.local` existant est conservé. L'analyse nécessite
aussi [Ollama et un modèle installé](doc/ollama.md).

## Données

Les offres, leur suivi, les analyses et les versions de CV sont enregistrés dans la base SQLite
locale `prisma/jobpilot.db`. Le dossier `data/CV/` peut contenir des fichiers source de CV ; ils ne
sont pas importés automatiquement. Sauvegardez vos données personnelles en lieu sûr.

## Documentation

- [Installation et démarrage](doc/setup.md)
- [Configuration d'Ollama](doc/ollama.md)
- [État de l'intégration Gemini](doc/gemini.md)
- [Installation du script Tampermonkey](doc/tampermonkey.md)
- [Guide utilisateur](doc/user-guide.md)
- [Guide développeur](doc/developer.md)
