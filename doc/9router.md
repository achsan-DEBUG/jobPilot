# Configurer 9Router

JobPilot utilise 9Router pour les fonctions IA. Configurez un fournisseur distant ou
[Ollama](ollama.md), en conteneur ou installé sur Windows.

Exécutez les commandes depuis la racine du projet, dans PowerShell.

## Préparer Podman et Compose

1. Activez la virtualisation et, dans une machine virtuelle Windows, la virtualisation imbriquée. Si
   [WSL 2](https://learn.microsoft.com/windows/wsl/install) n'est pas installé, exécutez PowerShell
   **en administrateur** :

   ```powershell
   wsl --install
   ```

   Redémarrez Windows si demandé. Cette commande installe aussi Ubuntu par défaut. Si WSL est déjà
   installé, vérifiez sa version avec `wsl --version` et mettez-le à jour avec `wsl --update`.

2. Installez [Podman Desktop](https://podman-desktop.io/) et Podman. Créez et démarrez une machine
   Podman avec le fournisseur WSL. Consultez le [guide Podman pour Windows][podman-windows].
3. Dans Podman Desktop, ouvrez **Settings > Resources > Compose** et sélectionnez **Setup** si
   nécessaire. Vérifiez le moteur et le fournisseur Compose :

   ```powershell
   podman info
   podman compose version
   ```

`podman compose` nécessite un fournisseur externe : consultez la
[configuration Compose de Podman Desktop](https://podman-desktop.io/docs/compose/setting-up-compose).

## Démarrer 9Router et Ollama en conteneurs

1. Configurez le [GPU NVIDIA](ollama.md#gpu-nvidia-avec-podman) ou le
   [GPU Radeon sous Linux](ollama.md#gpu-radeon-avec-podman-sous-linux) dans le
   [fichier Compose](../scripts/compose.yaml), ou retirez la demande GPU pour utiliser le CPU.
2. Libérez les ports 20128 et 11434, puis démarrez les services :

   ```powershell
   podman compose -f .\scripts\compose.yaml up -d
   podman compose -f .\scripts\compose.yaml ps
   podman compose -f .\scripts\compose.yaml logs 9router
   ```

3. Ouvrez <http://localhost:20128/dashboard> et
   [installez un modèle Ollama](ollama.md#modèle-en-conteneur).

Les ports sont publiés sur `127.0.0.1`. Les données persistent dans `data\9router` et `data\ollama`,
ignorés par Git. Docker Compose peut aussi utiliser ce fichier si son moteur prend en charge le
périphérique CDI ; sa configuration GPU dépend du moteur.

## Utiliser Ollama installé sur Windows

1. Arrêtez le conteneur Ollama s'il utilise déjà le port 11434 :

   ```powershell
   podman compose -f .\scripts\compose.yaml stop ollama
   ```

2. [Installez et démarrez Ollama sur Windows](ollama.md#ollama-installé-sur-windows).
3. Libérez le port 20128, puis démarrez seulement 9Router :

   ```powershell
   podman compose -f .\scripts\compose.yaml up -d 9router
   podman compose -f .\scripts\compose.yaml ps
   ```

4. Configurez l'accès réseau à Ollama et [reliez-le à 9Router](ollama.md#relier-ollama-à-9router).

## Démarrer 9Router seul sans Compose

Pour un fournisseur distant ou Ollama sur Windows, utilisez aussi l'[image
officielle][docker-9router] sans Compose. Ne démarrez pas ce conteneur et le service Compose 9Router
simultanément.

```powershell
New-Item -ItemType Directory -Force -Path .\data\9router | Out-Null
$routerData = (Resolve-Path .\data\9router).Path
podman run -d --name 9router `
  -p 127.0.0.1:20128:20128 `
  -v "${routerData}:/app/data" `
  -e DATA_DIR=/app/data `
  docker.io/decolua/9router:latest
podman ps -a --filter name=9router
podman logs 9router
```

Avec Docker Desktop, démarrez son moteur Linux et remplacez `podman` par `docker`. Vérifiez l'accès
au lecteur du projet.

## Configurer un fournisseur dans 9Router

1. Ouvrez <http://localhost:20128/dashboard> et changez le mot de passe initial. Consultez le
   [guide de démarrage 9Router](https://github.com/decolua/9router/blob/master/gitbook/content/en/getting-started/quick-start.md)
   pour les instructions de votre version.
2. Dans **Providers**, connectez un fournisseur distant ou
   [configurez Ollama](ollama.md#relier-ollama-à-9router). Notez l'identifiant exact du modèle,
   préfixe compris.
3. Si l'API est protégée, copiez la clé API 9Router. Elle est distincte de la clé du fournisseur.

## Relier JobPilot

Dans `.env.local`, configurez l'URL, le modèle et, si nécessaire, la clé API 9Router :

```dotenv
NINE_ROUTER_BASE_URL=http://localhost:20128/v1
NINE_ROUTER_API_KEY=
NINE_ROUTER_MODEL=provider/model-id
NINE_ROUTER_ANALYSIS_MODEL=
NINE_ROUTER_FORMAT_MODEL=
NINE_ROUTER_CV_MODEL=
```

- Remplacez `provider/model-id` par la valeur `id` d'un modèle dans
  `http://localhost:20128/v1/models` (champ `data[].id`). Connectez d'abord son fournisseur dans
  **Providers**. Par exemple, `openai/gpt-5` signifie le modèle `gpt-5` du fournisseur `openai`. Si
  l'API exige une clé, ajoutez-la à la requête.
- Laissez les trois variables de parcours vides pour utiliser `NINE_ROUTER_MODEL`.
- Si JobPilot tourne dans un conteneur sur le même réseau, utilisez par exemple
  `http://9router:20128/v1`.
- Redémarrez JobPilot, puis testez une analyse ou une mise en forme.

## Arrêter et sauvegarder

- Arrêtez les services Compose sans effacer leurs données :

  ```powershell
  podman compose -f .\scripts\compose.yaml down
  ```

- Pour le conteneur autonome, utilisez `podman stop 9router` et `podman start 9router`.
- Vérifiez la persistance : redémarrez 9Router et retrouvez sa configuration dans l'interface.
- Sauvegardez `data\9router` après arrêt du service ; restaurez-le avant redémarrage. Protégez ce
  dossier et ses sauvegardes : ils peuvent contenir des identifiants. Les modèles du conteneur
  Ollama sont dans `data\ollama`.

## Dépannage et confidentialité

- Si 9Router est inaccessible, vérifiez le moteur, le conteneur, le port 20128 et les droits
  d'écriture sur le dossier monté. Vérifiez les journaux avant de les partager.
- Les requêtes expirent après 200 secondes. Une réponse invalide ou incomplète produit une erreur,
  sans score ni document de remplacement.
- Les CV et offres transitent par 9Router et peuvent être transmis au fournisseur choisi. Vérifiez
  ses règles de confidentialité ; ne consignez ni prompts ni réponses.

[docker-9router]: https://github.com/decolua/9router/blob/master/DOCKER.md
[podman-windows]:
  https://github.com/containers/podman/blob/main/docs/tutorials/podman-for-windows.md
