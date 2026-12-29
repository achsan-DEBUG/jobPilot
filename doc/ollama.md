# Configurer Ollama

JobPilot utilise 9Router par défaut. Reliez-le à Ollama en conteneur ou installé sur Windows.
L'[adaptateur direct](#adaptateur-ollama-direct-inactif) reste disponible, mais inactif.

Choisissez un modèle adapté à la RAM et à la VRAM. Les exemples utilisent `qwen3.5:9b` ;
remplacez-le par le modèle installé de votre choix. Le
[calculateur Ollama GPU Calculator](https://aleibovici.github.io/ollama-gpu-calculator/) et
[llmfit](https://github.com/AlexsJones/llmfit#install) proposent des estimations à confirmer par
essai.

Exécutez les commandes Podman dans PowerShell depuis la racine du projet, après avoir
[préparé Podman et Compose](9router.md#préparer-podman-et-compose).

## Ollama en conteneur

Le [fichier Compose](../scripts/compose.yaml) démarre 9Router et Ollama, publie leurs ports sur
`127.0.0.1` et conserve les modèles dans `data\ollama`. Il demande un GPU NVIDIA par CDI.

### GPU NVIDIA avec Podman

1. Configurez WSL 2, le pilote NVIDIA et NVIDIA Container Toolkit dans la machine Podman selon le
   [guide GPU de Podman Desktop](https://podman-desktop.io/docs/podman/gpu).
2. Vérifiez la [compatibilité du GPU avec Ollama](https://docs.ollama.com/gpu), puis son accès
   depuis un conteneur :

   ```powershell
   podman run --rm --device nvidia.com/gpu=all docker.io/nvidia/cuda:11.0.3-base-ubuntu20.04 nvidia-smi
   ```

Le service Ollama demande déjà `nvidia.com/gpu=all`. Sans GPU ou CDI disponible, son démarrage peut
échouer.

### GPU Radeon avec Podman sous Linux

1. Installez le pilote ROCm compatible avec votre GPU selon le
   [guide Ollama pour les GPU AMD](https://docs.ollama.com/gpu). Vérifiez que `/dev/kfd` et
   `/dev/dri` existent sur l'hôte.
2. Dans `scripts/compose.yaml`, remplacez l'image Ollama et les périphériques NVIDIA par :

   ```yaml
   image: docker.io/ollama/ollama:rocm
   devices:
     - /dev/kfd:/dev/kfd
     - /dev/dri:/dev/dri
   ```

3. Démarrez Ollama et testez un modèle avec les étapes de la section
   [Modèle en conteneur](#modèle-en-conteneur). Vérifiez `ollama ps` pour confirmer son placement
   GPU.

Cette configuration ROCm vise un hôte Linux. Podman Desktop sous Windows utilise une machine WSL ;
les appareils `/dev/kfd` et `/dev/dri` ne constituent pas une configuration GPU Radeon vérifiée dans
cette machine. Pour utiliser Radeon sous Windows, installez Ollama nativement et suivez la
[documentation Windows d'Ollama](https://docs.ollama.com/windows).

Pour utiliser le CPU seul, retirez les lignes `devices` du service Ollama dans votre configuration
Compose. Après modification, recréez le service :

```powershell
podman compose -f .\scripts\compose.yaml up -d --force-recreate ollama
```

### Modèle en conteneur

1. [Démarrez les services](9router.md#démarrer-9router-et-ollama-en-conteneurs).
2. Téléchargez le modèle et vérifiez sa présence :

   ```powershell
   podman compose -f .\scripts\compose.yaml exec ollama ollama pull qwen3.5:9b
   podman compose -f .\scripts\compose.yaml exec ollama ollama list
   ```

3. Testez le modèle et vérifiez son placement avant son déchargement :

   ```powershell
   podman compose -f .\scripts\compose.yaml exec ollama ollama run qwen3.5:9b "Bonjour"
   podman compose -f .\scripts\compose.yaml exec ollama ollama ps
   ```

La colonne `PROCESSOR` indique `100% GPU`, `100% CPU` ou une répartition CPU/GPU. Si la liste est
vide, relancez le test. La taille du modèle, le contexte et la VRAM influencent le placement :
consultez la
[FAQ Ollama](https://docs.ollama.com/faq#how-can-i-tell-if-my-model-was-loaded-onto-the-gpu).

## Ollama installé sur Windows

1. Arrêtez tout conteneur Ollama utilisant le port 11434, puis installez et démarrez Ollama depuis
   la [page officielle](https://ollama.com/download).
2. Téléchargez et testez un modèle dans PowerShell :

   ```powershell
   ollama pull qwen3.5:9b
   ollama list
   ollama run qwen3.5:9b "Bonjour"
   ollama ps
   ```

3. [Démarrez uniquement 9Router](9router.md#utiliser-ollama-installé-sur-windows). Ne démarrez pas
   le conteneur Ollama sur le même port 11434.

Ollama écoute `127.0.0.1:11434` par défaut. Dans 9Router en conteneur, `localhost` désigne le
conteneur, pas Windows. Pour autoriser l'accès :

1. Identifiez une adresse Windows joignable depuis la machine Podman.
2. Réglez la variable utilisateur `OLLAMA_HOST` sur `<adresse-Windows-joignable>:11434`, en
   remplaçant la valeur entre chevrons. Quittez et redémarrez Ollama selon la
   [FAQ Ollama](https://docs.ollama.com/faq#how-do-i-configure-ollama-server).
3. Ouvrez un nouveau terminal pour que la commande `ollama` utilise la nouvelle adresse. Une écoute
   sur cette seule interface ne répond plus sur `localhost`.

**Attention :** l'API locale Ollama ne demande pas d'authentification. Avant d'élargir l'écoute,
limitez les sources autorisées avec le pare-feu. Ne publiez pas l'API sur Internet ; évitez
`0.0.0.0:11434` si une interface spécifique suffit. Si l'accès ne peut pas être restreint, gardez
l'écoute locale et utilisez les deux services en conteneurs ou l'adaptateur direct.

## Relier Ollama à 9Router

Dans **Providers**, ajoutez **Ollama Local** et indiquez l'URL accessible depuis le conteneur
9Router, sans `/v1` :

- Même projet Compose : `http://ollama:11434`.
- Ollama sur Windows : adresse Windows joignable, par exemple
  `http://host.containers.internal:11434` avec Podman ou `http://host.docker.internal:11434` avec
  Docker Desktop. Vérifiez ces noms et leur routage : ils dépendent du moteur et de WSL.

Testez la connexion depuis 9Router. Remplacez l'URL de l'exemple si Ollama tourne sur Windows :

```powershell
$probe = @'
fetch('http://ollama:11434/api/tags')
  .then(r => { if (!r.ok) throw Error(r.status); return r.json(); })
  .then(data => console.log(data.models.map(model => model.name)))
  .catch(error => { console.error(error.message); process.exit(1); });
'@
podman compose -f .\scripts\compose.yaml exec 9router node -e $probe
```

Pour un conteneur autonome créé avec `podman run`, utilisez `podman exec 9router node -e $probe`. La
commande doit afficher les modèles installés. En cas d'échec, vérifiez l'adresse, le port, l'écoute
et le pare-feu ; un test réussi depuis Windows ne garantit pas l'accès depuis le conteneur. Pour un
service Compose, utilisez `podman compose -f .\scripts\compose.yaml logs ollama` ou remplacez
`ollama` par `9router`. Vérifiez les journaux avant de les partager.

Dans 9Router, testez la connexion et notez l'identifiant complet du modèle, préfixe compris.
[Configurez ensuite JobPilot](9router.md#relier-jobpilot) avec cet identifiant dans
`NINE_ROUTER_MODEL` et, si nécessaire, la clé API 9Router. `OLLAMA_MODEL` ne sélectionne pas le
modèle utilisé par 9Router.

## Adaptateur Ollama direct inactif

Pour appeler Ollama sans 9Router, modifiez [`llm.ts`](../lib/llm.ts) : remplacez l'import et la
sélection de `nineRouterClient` par `ollamaClient` :

```typescript
import { ollamaClient } from "@/lib/ollama-client";

export const llmClient: LlmClient = ollamaClient;
```

- Dans `.env.local`, définissez `OLLAMA_MODEL` avec le nom exact du modèle, puis redémarrez
  JobPilot. La valeur par défaut est `qwen3.5:9b`.
- Le client utilise l'adresse fixe `http://localhost:11434` ; `OLLAMA_BASE_URL` n'est pas utilisée.
  Ollama sur Windows ou le port local du conteneur convient si JobPilot tourne sur le même poste.
- La fenêtre de contexte est de 16 384 tokens et le délai maximal de 200 secondes. Les erreurs sont
  signalées sans score de remplacement. L'interface peut toujours mentionner 9Router.
