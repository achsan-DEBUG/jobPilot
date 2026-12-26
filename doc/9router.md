# Configurer 9Router

Les fonctions d'analyse d'offre, de mise en forme et de génération de CV utilisent le point d'accès
compatible OpenAI de 9Router. Ce guide utilise l'[image Docker officielle de
9Router][docker-9router] avec Podman sur Windows 11 ; Docker Desktop peut aussi l'exécuter.

## Préparer Windows 11

Il faut une connexion Internet, Windows 11, la virtualisation matérielle activée et WSL 2. Dans une
machine virtuelle Windows, la virtualisation imbriquée doit également être disponible. Pour Podman
6, la documentation demande WSL 2.5.1 ou ultérieur.

1. Si WSL n'est pas installé, exécutez dans PowerShell **en administrateur**, puis redémarrez
   Windows si demandé :

   ```powershell
   wsl --install
   ```

   Cette commande installe aussi Ubuntu par défaut. Si WSL est déjà installé, vérifiez sa version
   avec `wsl --version` et mettez-le à jour au besoin avec `wsl --update`. Consultez le
   [guide d'installation WSL de Microsoft](https://learn.microsoft.com/windows/wsl/install).

2. Installez [Podman pour Windows](https://github.com/containers/podman/releases) version 6 ou
   ultérieure, choisissez le fournisseur WSL si l'installateur le propose, puis ouvrez un nouveau
   terminal PowerShell. Le client et la machine Linux Podman suffisent : Docker Desktop n'est pas
   nécessaire. Consultez le [guide Podman pour Windows][podman-windows] pour les prérequis.
3. Créez la machine une seule fois, puis démarrez-la :

   ```powershell
   podman machine init --provider wsl
   podman machine start
   podman info
   ```

   Si une machine Podman existe déjà, utilisez `podman machine list` et démarrez-la au lieu de
   l'initialiser à nouveau. Après un redémarrage de Windows, démarrez la machine si nécessaire.

## Démarrer le conteneur

Dans PowerShell, placez-vous à la racine du projet JobPilot. Créez le dossier persistant et lancez
le conteneur une seule fois :

```powershell
New-Item -ItemType Directory -Force -Path .\data\9router | Out-Null
$routerData = (Resolve-Path .\data\9router).Path
podman run -d --name 9router `
  -p 127.0.0.1:20128:20128 `
  -v "${routerData}:/app/data" `
  -e DATA_DIR=/app/data `
  docker.io/decolua/9router:latest
```

Le port est publié sur l'interface locale Windows uniquement. Le montage associe le dossier absolu
`data\9router` du projet à `/app/data` dans le conteneur ; `DATA_DIR` demande à 9Router d'y écrire
ses données. La configuration des fournisseurs et modèles, les identifiants enregistrés dans
l'interface et la base 9Router persistent ainsi après suppression ou recréation du conteneur, tant
que ce dossier est conservé. Son contenu peut inclure des secrets : limitez son accès, ne le
partagez pas et ne le versionnez pas. Le dossier `data/` est déjà ignoré par Git.

Pour Docker Desktop, démarrez son moteur Linux, puis utilisez la même commande en remplaçant
`podman` par `docker` ; les commandes `podman machine` ne s'appliquent pas. Vérifiez que Docker
Desktop peut accéder au lecteur contenant le projet.

Vérifiez le démarrage et ouvrez <http://localhost:20128/dashboard> :

```powershell
podman ps -a --filter name=9router
podman logs 9router
```

Si l'interface est inaccessible, vérifiez que la machine et le conteneur sont démarrés, que le port
20128 est libre et que le dossier monté est accessible en écriture. Les journaux peuvent contenir
des informations sensibles : ne les partagez pas sans vérification.

## Configurer les fournisseurs dans 9Router

1. Connectez-vous à l'interface et changez le mot de passe initial. Les instructions et valeurs
   initiales dépendent de la version : consultez le
   [guide de démarrage 9Router](https://github.com/decolua/9router/blob/master/gitbook/content/en/getting-started/quick-start.md).
   Gardez l'interface limitée au poste local.
2. Dans **Providers**, connectez le fournisseur choisi par OAuth ou ajoutez sa clé API, puis repérez
   l'identifiant exact d'un modèle disponible, préfixe du fournisseur inclus. Les modèles et les
   droits d'accès varient selon le fournisseur.
3. Copiez la clé API **9Router** affichée dans son interface. Elle est distincte de la clé du
   fournisseur : cette dernière reste configurée dans 9Router. Si l'accès API est protégé, utilisez
   la clé 9Router dans JobPilot.

## Relier JobPilot

Par défaut, JobPilot contacte `http://localhost:20128/v1`. Si JobPilot s'exécute dans un conteneur
relié au même réseau Docker que 9Router, configurez plutôt l'adresse du service, par exemple
`http://9router:20128/v1`.

Dans `.env.local`, définissez l'URL, un modèle disponible dans 9Router et, si nécessaire, la clé
d'accès :

```dotenv
NINE_ROUTER_BASE_URL=http://localhost:20128/v1
NINE_ROUTER_API_KEY=
NINE_ROUTER_MODEL=provider/model-id
NINE_ROUTER_ANALYSIS_MODEL=
NINE_ROUTER_FORMAT_MODEL=
NINE_ROUTER_CV_MODEL=
```

La clé est facultative et, lorsqu'elle est renseignée, est envoyée comme jeton Bearer. Les trois
variables de parcours remplacent `NINE_ROUTER_MODEL` uniquement lorsqu'elles contiennent un modèle.
Remplacez `provider/model-id` par l'identifiant exact choisi dans l'interface et renseignez la clé
9Router si elle est requise. Redémarrez JobPilot après toute modification de `.env.local`, puis
lancez une analyse ou une mise en forme pour vérifier l'accès au modèle.

## Arrêter et sauvegarder

Pour arrêter ou redémarrer le conteneur existant, sans relancer `run` :

```powershell
podman stop 9router
podman start 9router
```

Pour vérifier la persistance, configurez un fournisseur, arrêtez puis redémarrez le conteneur et
vérifiez que sa configuration reste visible dans l'interface. Pour sauvegarder les réglages, arrêtez
9Router et copiez le dossier `data\9router` complet vers un emplacement privé et protégé ; reprenez
ensuite le conteneur. Pour restaurer, arrêtez-le et restaurez le dossier avant de le redémarrer.
Protégez également les sauvegardes : elles peuvent contenir des identifiants.

## Données envoyées aux modèles

Les requêtes utilisent le protocole Chat Completions, sans diffusion en continu, avec un délai
maximal de 200 secondes. Une réponse invalide, incomplète ou refusée est signalée comme une erreur ;
aucun score ni document de remplacement n'est inventé.

L'analyse et la génération transmettent à 9Router le contenu du CV et de l'offre ; la mise en forme
transmet la description de l'offre. Le fournisseur associé au modèle choisi peut recevoir ces
données. Vérifiez ses conditions de confidentialité et ne consignez jamais les prompts ou les
réponses.

[docker-9router]: https://github.com/decolua/9router/blob/master/DOCKER.md
[podman-windows]:
  https://github.com/containers/podman/blob/main/docs/tutorials/podman-for-windows.md
