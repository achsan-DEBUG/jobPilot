# Guide développeur

## Structure

- `app/` : pages, actions serveur et API.
- `lib/` : base de données, validation, journalisation et intégrations IA.
- `prisma/` : schéma, migrations et base SQLite locale.
- `extension/` : script navigateur et pages indépendantes.

Les données persistantes de l'application sont dans `prisma/jobpilot.db`. Le client Prisma est
généré dans `generated/prisma/`. Voir [l'installation](setup.md) pour préparer l'environnement.

## Icônes

Les icônes de l'application proviennent uniquement de Font Awesome Free, installé comme dépendance
npm locale (aucun CDN). Importez `Icon` et les définitions d'icônes depuis `app/fa-icons.ts` ;
ajoutez-y toute nouvelle icône. Les boutons de formulaire passent leur icône à `SubmitButton` via la
propriété `icon`. Le chevron des listes déroulantes est défini dans `app/globals.css` à partir du
tracé SVG Font Awesome. Le favicon est `app/icon.svg`.

## Vérifications

```powershell
npm run format:check
npm run lint
npm run typecheck
npm run build
```

`npm run format` applique Prettier au dépôt. `npm test` lance les tests de l'application et
`npm run test:scripts` ceux des scripts.

## Vérification du format avant commit

Après `npm ci`, activez le hook Git une fois par clone :

```powershell
git config --local core.hooksPath .githooks
```

La commande `git config` remplace tout autre chemin de hooks configuré pour ce clone. Sur Unix,
rendez également le hook exécutable avec `chmod +x .githooks/pre-commit`.

Le hook vérifie avec Prettier le contenu indexé, sans modifier les fichiers ni l'index. Il utilise
la configuration et les fichiers d'exclusion présents dans le répertoire de travail. Si la
vérification échoue, formatez les fichiers indiqués puis indexez à nouveau les modifications
souhaitées ; en cas d'indexation partielle, vérifiez les changements avant de les ajouter.

Git permet de contourner le hook avec `git commit --no-verify` ; la CI vérifie aussi le formatage.
Pour tester le script du hook : `node --test scripts/check-staged-format.test.mjs`.

## Formatage après une réponse de Copilot

Le hook Copilot `agentStop` applique Prettier aux fichiers modifiés selon Git à la fin de chaque
réponse de l'agent, même si l'agent n'a modifié aucun fichier. Il inclut les fichiers indexés, non
indexés et non suivis, même si leurs modifications ne viennent pas de l'agent ; les fichiers ignorés
par Git ou Prettier sont exclus. Il modifie les fichiers de travail, mais jamais l'index : vérifiez
et indexez à nouveau les modifications souhaitées avant le commit, notamment en cas d'indexation
partielle.

Ce hook partagé nécessite les dépendances npm et un environnement Copilot qui autorise les hooks du
dépôt. Dans VS Code, ouvrez une nouvelle session Copilot dans un dossier approuvé et vérifiez le
hook dans **Hooks**. Voir la
[documentation des hooks VS Code](https://code.visualstudio.com/docs/agent-customization/hooks).

## Appels à Ollama

Tous les appels passent par `chatWithOllama` dans [`lib/ollama-client.ts`](../lib/ollama-client.ts),
marqué `server-only`. Ce module possède l'adresse locale, le modèle `OLLAMA_MODEL`, les options
communes, le délai de 200 secondes, la validation de l'enveloppe et les erreurs `OllamaError` sans
contenu personnel. Le délai reste actif jusqu'à la lecture complète de la réponse. Les réponses
vides, invalides ou tronquées sont refusées.

Les modules métier `lib/ollama.ts`, `lib/format-offer-ollama.ts` et `lib/generate-cv-ollama.ts` ne
font aucun appel HTTP : ils construisent les prompts et valident leurs résultats respectifs. Seuls
les deux premiers demandent une sortie JSON ; le CV reste du LaTeX. Tous utilisent
`temperature: 0.1`, `top_p: 0.85` et `num_ctx: 16384`. Une analyse invalide échoue sans inventer de
score ni remplacer l'analyse enregistrée. Ni les prompts, ni les réponses, ni les corps d'erreur
bruts d'Ollama ne sont journalisés.

## Mise en forme des offres

`POST /api/offres/format` utilise le même modèle `OLLAMA_MODEL` et le même serveur Ollama que
l’analyse CV/offre. La vérification d’origine compare `Origin` à `X-Forwarded-Host`, puis à `Host`
en son absence, comme les actions serveur Next.js ; l’URL interne de Next.js peut avoir un autre nom
d’hôte. Un reverse proxy doit définir `X-Forwarded-Host` avec l’hôte public et remplacer toute
valeur fournie par le client.

La génération de CV utilise une action serveur et le même serveur et modèle Ollama local. Les
suggestions sont enregistrées dans le JSON d'analyse avec une vérification de concurrence ; le CV
généré est enregistré comme version non maître liée à l'offre. Aucun prompt ni CV n'est journalisé
par cette fonctionnalité.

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
