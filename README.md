# JobPilot - Gestionnaire de candidatures intelligent

Dans le terminal VS Code, depuis le dossier JobPilot :

    npm install
    copy .env.example .env.local
    npm run setup
    npm run dev

Ouvrir http://127.0.0.1:3000.

## Qualité du code

ESLint nécessite Node.js 20.19+, 22.13+ ou 24+.

- `npm run lint` : vérifier le code avec ESLint.
- `npm run typecheck` : vérifier les types TypeScript.
- `npm run build` : compiler l'application pour la production.
- `npm run format:check` : vérifier le formatage avec Prettier.
- `npm run format` : appliquer le formatage Prettier.

VS Code recommande les extensions ESLint, Prettier et EditorConfig et formate les fichiers à
l'enregistrement.

## Intégration continue et publication

Chaque push et chaque création ou mise à jour de pull request exécutent les mêmes vérifications :
formatage, lint, types et compilation. Un push sur une branche avec une pull request ouverte
déclenche donc les deux workflows ; le résultat de **CI** est affiché sur la pull request.

Pour publier, lancer manuellement **Release** sur `main` et choisir `patch`, `minor` ou `major`.
Après les vérifications, le workflow incrémente la version, crée un commit et un tag, puis publie
une archive source et des notes générées sur GitHub. Les utilisateurs doivent installer les
dépendances et compiler l'application depuis cette archive.

Les fichiers de `.github/rulesets/` ne modifient pas automatiquement les règles sur GitHub : si ces
règles sont utilisées, configurer la vérification requise
`Checks / Format, lint, typecheck, and build` sur GitHub après son premier passage.

Le jeton utilisé pour la publication doit pouvoir écrire sur `main` et créer des tags et des
releases. Si les protections empêchent le `GITHUB_TOKEN` de pousser, configurer le secret
`RELEASE_TOKEN` avec un jeton à accès limité disposant du droit d'écriture sur le contenu et dont
l'identité est autorisée à contourner la règle de `main`. Ce contournement doit être configuré
explicitement sur GitHub ; les règles fournies ne l'autorisent pas pour les pushs directs.

Si `main` avance pendant l'exécution, le push échoue et il faut relancer le workflow. Les commits
créés avec `GITHUB_TOKEN` ne déclenchent pas de nouveaux workflows ; ceux créés avec un jeton
personnel peuvent les déclencher.

Si la création de la release échoue après le push, ne pas relancer le workflow : cela incrémenterait
à nouveau la version. Créer plutôt l'archive et la release à partir du tag existant, en remplaçant
`X.Y.Z` par la version publiée :

```sh
git archive --format=tar.gz --prefix=jobpilot-X.Y.Z/ -o jobpilot-X.Y.Z.tar.gz vX.Y.Z
gh release create vX.Y.Z jobpilot-X.Y.Z.tar.gz --verify-tag --generate-notes
```

## Logs backend

Configurer `LOG_LEVEL=INFO` dans `.env.local`, puis redémarrer le serveur. Les niveaux disponibles
sont `ERROR`, `WARN`, `INFO` (par défaut), `DEBUG` et `TRACE`. Le niveau choisi inclut les niveaux
moins verbeux : `INFO` affiche également `ERROR` et `WARN`. Une valeur invalide provoque une erreur
explicite.

Utiliser `logger` de `lib/logger.ts` côté serveur avec les méthodes `error`, `warn`, `info`, `debug`
et `trace`. Les arguments et substitutions (`%s`, `%d`, objets, erreurs, etc.) suivent le
comportement de `console.log`. Format : `[2026-12-12T19:30:50] [INFO] message`, avec le niveau
coloré en ANSI. Couleurs : `ERROR` rouge, `WARN` orange (terminal compatible 256 couleurs), `INFO`
bleu, `DEBUG` gris clair et `TRACE` gris foncé. La date est en UTC, à la seconde, sans suffixe de
fuseau horaire. Les erreurs sont écrites sur stderr, les autres logs sur stdout sauf `WARN`,
également écrit sur stderr.

`TRACE` affiche les prompts et extraits de réponses IA, qui peuvent contenir des données
personnelles ; ne l'activer que pour le diagnostic.

## 🤖 Configuration de l'IA - Option Gratuite (Recommandée)

### Mode 1 : Local AI avec Ollama

**Installation :**

```powershell
ollama pull qwen3.5:9b          # Télécharge le modèle (8-10 min la première fois)
```

Configurez `OLLAMA_MODEL` dans `.env.local` avec le nom du modèle installé (par défaut
`qwen3.5:9b`), puis redémarrez l'application :

    npm run dev

Le modèle configuré est affiché sur la page de l'offre. Chaque nouvelle analyse enregistre aussi le
modèle utilisé ; pour les analyses existantes, ce modèle reste inconnu jusqu'à leur actualisation.

### 🌐 Fonctionne avec le Greasemonkey - Stockage Autonome !

Le script `jobpilot.user.js` fonctionne **même sans l'application lancée** :

- ✅ Stocke les offres dans IndexedDB (navigateur)
- ✅ Sauvegarde dans fichier local (`extension/offers/offres.json`)
- ✅ Visualisez vos offres via `extension/offers-viewer.html`
- ✅ Compatible avec n'importe quel site de recrutement !

Voir [`INSTALL-MISTRAL.md`](./INSTALL-MISTRAL.md) pour installation du Greasemonkey.

### Mode 2 : Google Gemini Cloud (optionnel - payant après usage gratuit)

Obtenez une clé sur https://aistudio.google.com/api-keys et collez dans `.env.local`. ⚠️ Attention :
vos données sont utilisées par Google pour entraîner leurs modèles.

---

## 📖 Documentation complète

- [`INSTALL-QWEN.md`](./INSTALL-QWEN.md) → Installation Greasemonkey + Greasyfork + guide complet
  (inclut configuration Qwen autonome)
- [`Ollama-Setup.md`](./Ollama-Setup.md) → Configuration Ollama pas à pas
- [`SUMMARY-QWEN.md`](./SUMMARY-QWEN.md) → Résumé configuration finale Qwen
