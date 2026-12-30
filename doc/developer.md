# Guide développeur

## Structure du projet

- `app/` : pages, actions serveur, composants et routes API.
- `lib/` : accès SQLite, validation, journalisation et intégrations IA.
- `prisma/` : schéma, migrations et base SQLite locale.
- `generated/prisma/` : client Prisma généré.
- `extension/` : script navigateur Tampermonkey et vues HTML indépendantes.
- `data/CV/` : sources LaTeX du CV maître.
- `scripts/` : préflight PDF, hooks et scripts de maintenance.

Les données persistantes sont dans `prisma/jobpilot.db`. Le client Prisma doit être régénéré après
toute modification du schéma.

Consultez [l'installation](setup.md) avant de démarrer ou de préparer le moteur PDF.

## Vérifications locales

```powershell
npm run format:check
npm run lint
npm run typecheck
npm test
npm run test:scripts
npm run build
```

- `npm run format` applique Prettier à l'ensemble du dépôt.
- `npm test` lance les tests applicatifs sous `lib/`.
- `npm run test:scripts` lance les tests des scripts.

## Icônes

- Les icônes proviennent uniquement de Font Awesome Free installé localement.
- Importez `Icon` et les définitions depuis [`app/fa-icons.ts`](../app/fa-icons.ts).
- Ajoutez toute nouvelle icône à ce module.
- Passez l'icône d'un bouton de formulaire via la propriété `icon` de `SubmitButton`.
- Le favicon est [`app/icon.svg`](../app/icon.svg).
- Aucun CDN Font Awesome ou service externe n'est requis.

## Hooks Git et formatage

Activez une fois le hook de validation installé dans le dépôt :

```powershell
git config --local core.hooksPath .githooks
```

Sur Unix, rendez aussi le hook exécutable :

```shell
chmod +x .githooks/pre-commit
```

Le hook `pre-commit` vérifie avec Prettier les fichiers ajoutés ou modifiés qui sont indexés. Il ne
modifie ni l'index ni les fichiers. Après un échec, formatez les fichiers concernés puis indexez les
modifications souhaitées.

Testez le script du hook :

```powershell
node --test scripts/check-staged-format.test.mjs
```

Git peut contourner le hook avec `git commit --no-verify`. La CI vérifie aussi le formatage.

Le hook Copilot `agentStop` exécute
[`scripts/format-agent-changes.mjs`](../scripts/format-agent-changes.mjs). Il applique Prettier aux
fichiers détectés comme modifiés ou non suivis, hors fichiers ignorés par Git ou Prettier. Il
modifie les fichiers de travail, pas l'index. Vérifiez puis indexez les modifications voulues avant
un commit.

## Clients de modèles IA

- Les parcours métier utilisent [`chatWithLlm`](../lib/llm.ts), dont le contrat est défini dans
  [`llm-client.ts`](../lib/llm-client.ts).
- [`nine-router-client.ts`](../lib/nine-router-client.ts) implémente le protocole OpenAI Chat
  Completions ; [`ollama-client.ts`](../lib/ollama-client.ts) reste un adaptateur alternatif.
- `NINE_ROUTER_BASE_URL` sélectionne l'URL de base ; la valeur par défaut est
  `http://localhost:20128/v1`.
- `NINE_ROUTER_MODEL` est le modèle par défaut. `NINE_ROUTER_ANALYSIS_MODEL`,
  `NINE_ROUTER_FORMAT_MODEL` et `NINE_ROUTER_CV_MODEL` peuvent le remplacer par parcours.
- Chaque appel utilise une durée maximale de 200 secondes.
- Les appels utilisent `temperature: 0.1` et `top_p: 0.85` ; une sortie JSON demande le format
  `json_object`.
- Les réponses incomplètes, invalides ou tronquées sont refusées.

Les modules métier construisent les prompts et valident les sorties :

- l'analyse et la mise en forme exigent du JSON ;
- la génération demande un document LaTeX complet ;
- aucun prompt, CV, offre ou corps brut d'erreur du fournisseur n'est journalisé.
- une analyse invalide ne produit pas de score de remplacement.

## Mise en forme des offres

`POST /api/offres/format` vérifie l'offre, limite la description et délègue la mise en forme à
9Router.

- Un identifiant manquant, invalide ou inconnu retourne une erreur de validation ou `404`.
- 9Router indisponible ou une sortie invalide retourne `422`.
- La route refuse les origines dont l'hôte ne correspond pas à la requête.
- Pour un proxy inverse, configurez `X-Forwarded-Host` avec l'hôte public.

## Rendu PDF des CV

Le rendu PDF est exclusivement serveur et Windows. La préparation du runtime est décrite dans
[Préparer le moteur PDF Windows](setup.md#préparer-le-moteur-pdf-windows).

Composants principaux :

- [`lib/cv-render-model.ts`](../lib/cv-render-model.ts) : états et transitions.
- [`lib/cv-render.ts`](../lib/cv-render.ts) : demandes, claims, métadonnées et PDF.
- [`lib/cv-render-process.ts`](../lib/cv-render-process.ts) : lancement de pdfLaTeX et vérification
  du runtime.
- [`scripts/cv-sandbox.ps1`](../scripts/cv-sandbox.ps1) : AppContainer et Job Object, sans réseau.
- [`scripts/cv-preflight.ts`](../scripts/cv-preflight.ts) : préparation opérateur, hors HTTP.

Les états sont `pending`, `rendering`, `ready` et `failed`. Une demande `failed` peut être retrouvée
en `pending`. Une compilation déjà `ready` n'est pas remplacée pour la même clé.

La clé combine la source UTF-8 exacte, l'empreinte du runtime et le profil de compilation. Une ligne
unique par clé et un claim conditionnel empêchent les compilations concurrentes. Les tâches `after`
de Next.js sont best-effort : elles ne constituent pas une file durable.

Routes :

- `POST /cv/[id]/pdf` : demande asynchrone de génération.
- `GET /cv/[id]/pdf?status` : lit l'état.
- `GET /cv/[id]/pdf` et `?download` : servent le PDF enregistré.

Les PDF sont limités à 16 Mio. Les sources sont limitées à 500 Ko. Une compilation est limitée à 90
secondes.

PDF.js est chargé côté navigateur depuis les ressources locales du projet. Aucun CDN ou service PDF
externe n'est utilisé.

Tests du rendu PDF :

```powershell
npm test
```

Après préparation du runtime, activez les vérifications natives pour le processus courant :

```powershell
$env:CV_NATIVE_TESTS = '1'
npm test
Remove-Item Env:\CV_NATIVE_TESTS
```

Le test d'isolation réseau utilise `texlua` et LuaSocket dans le runtime MiKTeX privé. Les tests
synthétiques utilisent une base temporaire. Les CV personnels et journaux bruts de compilation ne
doivent pas être publiés dans les sorties des tests.

## Journaux

`LOG_LEVEL` accepte `ERROR`, `WARN`, `INFO`, `DEBUG` ou `TRACE`.

- `.env.local` fournit `DEBUG` dans l'exemple du dépôt.
- Sans variable, le logger utilise `INFO`.
- Une valeur invalide provoque une erreur au démarrage.
- `TRACE` expose uniquement les étapes secondaires : aucun CV, offre ou prompt brut.

Redémarrez le serveur après toute modification de `.env.local`.

## CI et publication

Les workflows GitHub exécutent le formatage, le lint, les types, les tests et la compilation :

- sur chaque push
- sur chaque pull request
- avant une release

Pour publier une version depuis `main`, lancez manuellement **Release** avec `patch`, `minor` ou
`major`. Le workflow crée le commit de version, le tag, puis la release GitHub.

Le jeton doit pouvoir écrire sur `main` et créer des tags et releases. Si `GITHUB_TOKEN` est bloqué
par une protection, configurez `RELEASE_TOKEN` avec les autorisations nécessaires.

Si la release échoue après la création du tag, ne relancez pas le workflow. Créez directement
l'archive et la release depuis le tag existant :

```powershell
git archive --format=tar.gz --prefix=jobpilot-X.Y.Z/ -o jobpilot-X.Y.Z.tar.gz vX.Y.Z
gh release create vX.Y.Z jobpilot-X.Y.Z.tar.gz --verify-tag --generate-notes
```
