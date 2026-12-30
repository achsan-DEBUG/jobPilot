# JobPilot

JobPilot est une application locale pour suivre ses candidatures, gérer ses CV LaTeX et comparer une
offre à son CV avec 9Router. Les versions enregistrées peuvent être compilées côté serveur,
affichées dans le navigateur avec PDF.js et téléchargées en PDF après
[préparation de MiKTeX](doc/setup.md#préparer-le-moteur-pdf-windows).

## Démarrage rapide

Avec Node.js 26 et npm installés, depuis le dossier du projet dans PowerShell :

```powershell
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run setup
npm run dev
```

Ces commandes initialisent la base locale avec le schéma actuel. Ouvrez <http://127.0.0.1:3000>. Le
fichier `.env.local` existant est conservé. L'analyse nécessite aussi
[9Router configuré](doc/9router.md).

## Données

Les offres, leur suivi, les analyses et les versions de CV sont enregistrés dans la base SQLite
locale `prisma/jobpilot.db`, ainsi que les PDF générés et leur état de cohérence. Le dossier
`data/CV/` peut contenir des fichiers source de CV ; ils ne sont pas importés automatiquement.
Sauvegardez vos données personnelles en lieu sûr.

## Documentation

- [Installation et démarrage](doc/setup.md)
- [Configuration de 9Router](doc/9router.md)
- [Ollama : conteneur, installation locale et adaptateur direct](doc/ollama.md)
- [Installation du script Tampermonkey](doc/tampermonkey.md)
- [Guide utilisateur](doc/user-guide.md)
- [Guide développeur](doc/developer.md)
