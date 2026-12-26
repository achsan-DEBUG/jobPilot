# Installation et démarrage

## Prérequis

- [Node.js 26](https://nodejs.org/) et npm. Node.js 26 est utilisé par la CI.
- Un navigateur web.
- Les fichiers du projet, obtenus par clonage ou depuis une archive source.

SQLite est fourni par les dépendances du projet : aucune installation séparée n'est nécessaire.
[9Router](9router.md) est nécessaire pour les fonctions IA ; son guide explique son installation
avec Podman et WSL 2 sur Windows 11. [Tampermonkey](tampermonkey.md) est facultatif pour capturer
des offres.

La génération PDF nécessite Windows, PowerShell 7, MiKTeX portable et Perl portable. Elle reste
facultative : l'application et le téléchargement `.tex` fonctionnent sans ces outils. Aucun lecteur
PDF installé sur le poste utilisateur n'est nécessaire.

## Installation

Dans PowerShell, depuis le dossier du projet :

```powershell
npm ci
if (-not (Test-Path .env.local)) { Copy-Item .env.example .env.local }
npm run setup
```

Si `.env.local` existe déjà, conservez-le au lieu de le remplacer. `npm run setup` initialise le
schéma Prisma 8 dans la base locale (`prisma/jobpilot.db`) et émet le contrat. Pour repartir d'une
base vide, arrêtez l'application, sauvegardez vos données, supprimez uniquement
`prisma/jobpilot.db`, puis relancez `npm run setup`.

## Créer une migration de fonctionnalité

Pour chaque évolution du schéma, depuis le dossier du projet :

1. Modifiez [prisma/schema.prisma](../prisma/schema.prisma).
2. Émettez le contrat et planifiez une migration nommée selon la fonctionnalité :

   ```powershell
   npm run contract:emit
   npm run db:plan -- --name suivi-des-candidatures
   ```

3. Examinez la migration créée sous `prisma/migrations/app/`. Ajoutez une transformation de données
   si le changement le nécessite, puis réémettez les artefacts de migration depuis son
   `migration.ts`.
4. Appliquez les migrations en attente :

   ```powershell
   npm run db:migrate
   ```

Les migrations appliquées et leurs contrats restent dans `prisma/migrations/`. Ne modifiez pas une
migration déjà appliquée ; créez-en une nouvelle pour les évolutions suivantes.

Dans `.env.local`, remplacez la valeur d'exemple de `JOBPILOT_TOKEN` par un secret personnel si vous
utilisez le script navigateur. Ne partagez pas ce fichier. Consultez les guides [Ollama](ollama.md)
et [9Router](9router.md) pour la configuration du service IA.

## Configuration avancée

Les variables de `.env.local`, proposées dans [`.env.example`](../.env.example), sont :

- `LOG_LEVEL` : niveau des journaux serveur (`ERROR`, `WARN`, `INFO`, `DEBUG` ou `TRACE`). Par
  défaut : `DEBUG`. Une valeur invalide provoque une erreur. `TRACE` décrit les étapes secondaires
  sans journaliser les CV, les offres ni les prompts ; réservez-le aux diagnostics temporaires.
- `NINE_ROUTER_BASE_URL` : URL de base compatible OpenAI ; valeur proposée :
  `http://localhost:20128/v1`. Si JobPilot tourne dans un autre conteneur, utilisez le nom du
  service Docker, par exemple `http://9router:20128/v1`.
- `NINE_ROUTER_API_KEY` : clé facultative envoyée en Bearer. Ne partagez pas cette valeur.
- `NINE_ROUTER_MODEL` : modèle par défaut configuré dans 9Router. Cette valeur est requise.
- `NINE_ROUTER_ANALYSIS_MODEL`, `NINE_ROUTER_FORMAT_MODEL` et `NINE_ROUTER_CV_MODEL` : remplacements
  facultatifs du modèle pour chaque parcours ; vide, chaque variable utilise `NINE_ROUTER_MODEL`.
- `OLLAMA_MODEL` : modèle conservé pour l'adaptateur Ollama, qui n'est pas utilisé par les parcours
  actuels. Consultez le guide [Ollama](ollama.md) pour les détails de cet adaptateur.
- `JOBPILOT_TOKEN` : secret partagé avec le script navigateur pour enregistrer des offres via l'API.
  Le script doit envoyer la même valeur dans l'en-tête `x-jobpilot-token` ; un jeton absent ou
  incorrect entraîne une réponse `401`. Remplacez la valeur d'exemple par un secret personnel.
- `CV_RENDERER_ROOT` : chemin absolu d'un runtime PDF portable privé. Par défaut :
  `data\cv-renderer\runtime` dans le projet. Préparez ce dossier comme indiqué ci-dessous, puis
  redémarrez le serveur après toute maintenance.

Les offres et CV envoyés aux fonctions IA transitent par 9Router et peuvent être transmis à un
fournisseur distant selon le modèle sélectionné. Vérifiez la configuration et les règles de
confidentialité du fournisseur. Ne partagez ni ne versionnez `.env.local`. Redémarrez le serveur
après toute modification.

## Préparer le moteur PDF Windows

Utilisez [MiKTeX portable](https://miktex.org/howto/portable-miktex),
[Strawberry Perl portable](https://strawberryperl.com/releases.html) et
[PowerShell 7](https://learn.microsoft.com/powershell/scripting/install/installing-powershell-on-windows).
Vérifiez les sommes de contrôle des archives avec celles publiées par leurs fournisseurs.

Le moteur utilise un AppContainer Windows sans capacité réseau et un Job Object limitant la mémoire,
les processus et la durée. Il ne nécessite ni mot de passe de compte Windows ni règle de pare-feu.
Ne remplacez pas ce lancement par une compilation sous le compte de l'application.

### Installer un runtime privé

Arrêtez JobPilot pendant l'installation et toute mise à jour du runtime. Ne pointez jamais
`CV_RENDERER_ROOT` vers le dossier du projet, une installation partagée ou des données personnelles.

Pour partir d'installations locales **portables** déjà fonctionnelles, utilisez
[le script PowerShell](../scripts/init-cv-sandbox.ps1) ou
[sa variante Bash](../scripts/init-cv-sandbox.sh). MiKTeX doit contenir `texmfs` (ou le chemin
fourni doit être `texmfs` lui-même), avec latexmk déjà installé. Le chemin Perl désigne la racine
Strawberry contenant `perl\bin\perl.exe`, pas le dossier `bin`.

```powershell
pwsh -NoProfile -File .\scripts\init-cv-sandbox.ps1 `
  -MiktexDir 'C:\outils\miktex-portable' -PerlDir 'C:\outils\strawberry-perl'
```

Depuis Git Bash/MSYS2, ou WSL avec l'interopérabilité Windows et `pwsh.exe` sur le `PATH` :

```bash
bash scripts/init-cv-sandbox.sh 'C:\outils\miktex-portable' 'C:\outils\strawberry-perl'
```

Les deux variantes copient les outils dans `CV_RENDERER_ROOT`, ou par défaut dans
`data\cv-renderer\runtime`, puis vérifient Perl, pdfLaTeX et latexmk. Elles refusent une destination
non vide, les liens/jonctions et tout chevauchement avec les sources. Elles ne téléchargent rien, ne
modifient pas les installations sources ni `.env.local`. La copie ne change pas les ACL ; une
préparation isolée applique puis retire les permissions temporaires habituelles. Une installation
MiKTeX non portable dépendant de dossiers utilisateur externes n'est pas prise en charge. Bash
délègue les opérations au script PowerShell ; il ne crée pas un moteur PDF Linux.

Pour choisir une destination privée et lancer immédiatement la préparation isolée d'un CV autonome :

```powershell
pwsh -NoProfile -File .\scripts\init-cv-sandbox.ps1 `
  -MiktexDir 'C:\outils\miktex-portable' -PerlDir 'C:\outils\strawberry-perl' `
  -RuntimeDir 'C:\JobPilot-runtime' -MasterTex 'C:\prive\cv-maitre.tex'
```

```bash
bash scripts/init-cv-sandbox.sh \
  'C:\outils\miktex-portable' 'C:\outils\strawberry-perl' \
  'C:\JobPilot-runtime' 'C:\prive\cv-maitre.tex'
```

Enregistrez une destination personnalisée dans `CV_RENDERER_ROOT` de `.env.local`, puis redémarrez
JobPilot. Sans CV fourni, aucun manifeste n'est créé : effectuez la préparation ci-dessous pour
activer les PDF. En cas d'échec de copie ou de vérification, le dossier partiel reste sans manifeste
; utilisez une nouvelle destination vide après avoir corrigé la cause. Les scripts ne remplacent
jamais un runtime existant.

Pour une installation manuelle :

Depuis le projet, créez `data\cv-renderer\runtime\miktex`, puis installez ou copiez **uniquement**
le dossier `texmfs` d'une installation MiKTeX portable dans ce dossier. Extrayez Strawberry Perl
portable dans `data\cv-renderer\runtime\perl`.

Les chemins attendus sont :

```text
data\cv-renderer\runtime\miktex\texmfs\install\miktex\bin\x64\pdflatex.exe
data\cv-renderer\runtime\miktex\texmfs\install\scripts\latexmk\latexmk.pl
data\cv-renderer\runtime\perl\perl\bin\perl.exe
```

Installez latexmk dans cette copie privée, jamais dans l'installation partagée :

```powershell
$runtime = Join-Path $PWD 'data\cv-renderer\runtime'
& "$runtime\perl\perl\bin\perl.exe" --version
& "$runtime\miktex\texmfs\install\miktex\bin\x64\pdflatex.exe" --disable-installer --version
& "$runtime\miktex\texmfs\install\miktex\bin\x64\miktex.exe" --disable-installer packages install latexmk
Get-Command pwsh.exe
```

Le compte exécutant JobPilot doit pouvoir lire ces fichiers, modifier les ACL du runtime privé et
créer des AppContainers. Seul le workspace de la compilation est accordé en écriture au compilateur
; le runtime lui est accordé en lecture/exécution. Les ACL temporaires et les profils sont retirés
après chaque génération.

### Compiler une première fois le CV maître

Importez le CV maître, puis utilisez **Télécharger le .tex** sur sa page pour exporter sa version
enregistrée dans un fichier privé. Ce CV doit être autonome : pas d'image externe, de fichier
personnel `.sty`, d'inclusion d'un autre document ou de commande nécessitant shell escape.

Depuis le projet :

```powershell
npm run cv:preflight -- 'C:\chemin\prive\cv-maitre.tex' provision
```

Le dernier argument `provision` autorise explicitement l'installation de packages manquants pendant
une première compilation opérateur. Cette étape n'est jamais accessible depuis le navigateur et
conserve shell escape désactivé. latexmk relance pdfLaTeX pour résoudre les références.

La commande compile ensuite le même CV dans l'AppContainer, **sans réseau et sans installation de
packages**. Elle vérifie l'en-tête et le marqueur de fin du PDF, supprime les fichiers temporaires
et les journaux MiKTeX du runtime privé, puis écrit `manifest.json` avec l'empreinte de
l'environnement. Un échec retire le manifeste : le moteur reste indisponible plutôt que compiler
sans isolation. Le PDF de préparation n'est pas ajouté à la base de l'application.

Pour vérifier ultérieurement les dépendances déjà installées, sans autoriser d'installation :

```powershell
npm run cv:preflight -- 'C:\chemin\prive\cv-maitre.tex'
```

Préparer le maître ne garantit pas les dépendances d'une nouvelle version utilisant d'autres
packages. Si nécessaire, arrêtez le serveur, préparez cette version avec la même commande, puis
redémarrez. L'empreinte est recalculée automatiquement ; les anciens PDF restent disponibles mais ne
sont plus confirmés à jour.

### Dépanner la préparation

- Perl ou latexmk absent : vérifiez les chemins portables ci-dessus.
- Package manquant : relancez la préparation opérateur avec `provision`.
- Police absente : installez-la dans le runtime TeX privé, pas seulement sur votre session Windows.
- Document non autonome : retirez les références aux fichiers externes.
- Isolation ou permissions refusées : vérifiez Windows, PowerShell 7 et les droits sur les dossiers
  privés ; n'activez jamais une compilation non isolée pour contourner l'erreur.
- Délai ou limites dépassés : simplifiez le document. Une compilation ordinaire est limitée à 90
  secondes, 512 Mio de mémoire cumulée, 12 processus et 32 Mio de fichiers de travail. Le PDF
  conservé est limité à 16 Mio.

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
