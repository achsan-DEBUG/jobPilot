# Adaptateur Ollama

Les parcours actuels utilisent 9Router. Le client [`ollama-client.ts`](../lib/ollama-client.ts) et
ses tests sont conservés comme adaptateur alternatif, mais ne sont pas sélectionnés par
l'application.

Pour réactiver cet adaptateur, sélectionnez `ollamaClient` dans [`llm.ts`](../lib/llm.ts). Le modèle
Ollama est configuré avec `OLLAMA_MODEL` ; à défaut, le client conserve `qwen3.5:9b`. Le client
contacte actuellement `http://localhost:11434` et utilise la fenêtre de contexte Ollama de 16 384
tokens.

## Configurer Ollama (legacy)

Ollama permet à JobPilot d'analyser une offre avec un modèle local. Pour son installation et son
fonctionnement, consultez la [documentation officielle Ollama](https://docs.ollama.com/) et la
[page de téléchargement](https://ollama.com/download).

Choisissez un modèle adapté à votre matériel : son exécution dépend de la RAM disponible, du
processeur et du GPU (notamment de sa VRAM). Le
[calculateur Ollama GPU Calculator](https://aleibovici.github.io/ollama-gpu-calculator/) peut vous
aider à estimer quels modèles sont compatibles ; confirmez ensuite par un essai local.

Pour une évaluation locale, vous pouvez aussi installer
[llmfit](https://github.com/AlexsJones/llmfit#install), qui détecte votre matériel et recommande des
modèles adaptés. Sous Windows avec WinGet, installez-le puis lancez son interface dans un terminal :

```powershell
winget install --exact --id AlexsJones.llmfit
llmfit
```

Ces recommandations restent des estimations à confirmer avec Ollama.

1. Installez et démarrez Ollama.
2. Dans un terminal, téléchargez puis vérifiez le modèle :

   ```powershell
   ollama pull qwen3.5:9b
   ollama list
   ```

3. Dans `.env.local`, définissez `OLLAMA_MODEL=qwen3.5:9b`, ou indiquez le nom exact d'un autre
   modèle installé. Ce modèle est utilisé par défaut si la variable est absente.
4. Redémarrez JobPilot, importez un CV maître et lancez l'analyse d'une offre avec une description.

JobPilot contacte Ollama à `http://localhost:11434`. La variable `OLLAMA_BASE_URL` présente dans
`.env.example` n'est pas utilisée par le code actuel.

Si l'analyse échoue, vérifiez qu'Ollama est démarré, que `ollama list` affiche le modèle configuré
et que le nom correspond à `OLLAMA_MODEL`. Une réponse invalide ou incomplète est signalée comme une
erreur : l'analyse précédente reste enregistrée et aucun score de remplacement n'est inventé. Les
résultats IA valides restent à vérifier.

L'analyse, la mise en forme et la génération de CV utilisent le même client côté serveur, une
fenêtre de contexte de 16 384 tokens et un délai maximal de 200 secondes, lecture de la réponse
comprise. Cette fenêtre nécessite suffisamment de mémoire pour le modèle choisi. Si les données la
dépassent, réduisez la description ou les suggestions avant de réessayer.
