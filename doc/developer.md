# Guide développeur

## Structure

- `app/` : pages, actions serveur et API.
- `lib/` : base de données, validation, journalisation et intégrations IA.
- `prisma/` : schéma, migrations et base SQLite locale.
- `extension/` : script navigateur et pages indépendantes.

Les données persistantes de l'application sont dans `prisma/jobpilot.db`. Le client Prisma est
généré dans `generated/prisma/`. Voir [l'installation](setup.md) pour préparer l'environnement.

## Vérifications

```powershell
npm run format:check
npm run lint
npm run typecheck
npm run build
```

`npm run format` applique Prettier au dépôt. Les fichiers de test utilisent l'API Node.js, mais
aucune commande de test globale n'est définie dans `package.json`.

## Journaux

Configurez `LOG_LEVEL` dans `.env.local` : `ERROR`, `WARN`, `INFO`, `DEBUG` ou `TRACE`. La valeur
par défaut est `INFO` ; redémarrez le serveur après modification. `TRACE` peut exposer des prompts
et des réponses contenant des données personnelles : réservez-le à un diagnostic temporaire.

## CI et publication

Les workflows GitHub exécutent les vérifications de formatage, lint, types et compilation sur les
pushs et les pull requests. Pour publier, lancez manuellement **Release** sur `main` avec `patch`,
`minor` ou `major` : après vérification, le workflow crée un commit, un tag et une release avec une
archive source.

Le jeton de publication doit pouvoir écrire sur `main` et créer des tags et releases. Si les
protections empêchent `GITHUB_TOKEN` de pousser, configurez le secret `RELEASE_TOKEN` et les
autorisations GitHub nécessaires. Les fichiers `.github/rulesets/` n'activent pas eux-mêmes les
règles sur GitHub.

Si la création de la release échoue après le push du tag, ne relancez pas le workflow : créez
l'archive et la release à partir du tag existant, en remplaçant `X.Y.Z` par la version publiée :

```powershell
git archive --format=tar.gz --prefix=jobpilot-X.Y.Z/ -o jobpilot-X.Y.Z.tar.gz vX.Y.Z
gh release create vX.Y.Z jobpilot-X.Y.Z.tar.gz --verify-tag --generate-notes
```
