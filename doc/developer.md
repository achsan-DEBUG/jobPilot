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
par défaut est `DEBUG` ; redémarrez le serveur après modification. Les messages `TRACE` décrivent
les étapes secondaires sans inclure de CV, d’offre ni de prompt ; réservez ce niveau à un diagnostic
temporaire.

## Rendu PDF des CV

Le rendu est exclusivement serveur, sous Windows. Voir la
[préparation de MiKTeX et du maître](setup.md#préparer-le-moteur-pdf-windows).

- `lib/cv-render-model.ts` définit la machine à états et les limites.
- `lib/cv-render.ts` possède les demandes, claims atomiques, états et PDF dans Prisma/SQLite.
- `lib/cv-render-process.ts` orchestre latexmk et vérifie le runtime portable.
- `scripts/cv-sandbox.ps1` charge le lanceur natif AppContainer/Job Object de
  `scripts/cv-sandbox.cs`. Il n'accorde aucune capacité réseau.
- `scripts/cv-preflight.ts` est réservé à la préparation opérateur, hors HTTP.

Une demande passe de `pending` à `rendering`, puis à `ready` ou `failed`. Un échec peut revenir à
`pending` ; un PDF réussi n'est jamais remplacé sous la même clé. La clé dépend des octets UTF-8
exacts de la source, de l'empreinte des fichiers du runtime et du profil de compilation. Le runtime
doit rester immuable pendant l'exécution du serveur ; son contenu est vérifié au premier accès après
démarrage, et toute maintenance nécessite préparation et redémarrage.

Une ligne unique par clé et un claim conditionnel empêchent les compilations concurrentes du même
document. `after` Next.js exécute la tâche après la réponse HTTP ; il est best-effort, pas une queue
durable autonome. Les demandes interrompues deviennent réessayables après expiration du délai
uniquement lorsque le PID enregistré du lanceur n'existe plus. Le compilateur ne démarre qu'après
enregistrement de ce PID. Le Job Object termine ses descendants si le lanceur disparaît.
L'utilisateur relance explicitement les tâches interrompues.

`POST /cv/[id]/pdf` demande une génération avec validation d'identifiant et d'origine.
`GET /cv/[id]/pdf?status` lit l'état. `GET /cv/[id]/pdf` et `?download` servent les octets SQLite,
sans compilation et avec `Cache-Control: private, no-store`. Le runtime n'accède pas à SQLite :
seules des données temporaires sont échangées avec le lanceur. La sauvegarde de la base conserve les
sources, PDF et métadonnées ; sauvegardez le runtime séparément pour conserver exactement le même
environnement.

PDF.js est chargé à la demande côté navigateur. Son worker, les CMaps, polices et autres ressources
sont servis par une route versionnée limitée aux fichiers autorisés, sans CDN ni service de lecture
externe. Le lecteur conserve les couches texte et annotations, sans gestionnaire de scripts PDF. Les
fichiers personnels sous `data` sont exclus du tracing de production.

Les tests portables utilisent des documents synthétiques et une base temporaire :

```powershell
npm test
```

Après préparation du runtime, activez les vérifications natives pour ce processus PowerShell :

```powershell
$env:CV_NATIVE_TESTS = '1'
npm test
Remove-Item Env:\CV_NATIVE_TESTS
```

Ces tests vérifient la compilation isolée, l'interdiction de lecture d'un fichier privé, shell
escape, le réseau local et l'arrêt sur timeout. Ni les CV réels ni les journaux bruts de compilation
ne sont publiés dans les sorties des tests.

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
