# 🚀 INSTALLATION RAPIDE - Qwen 3.5:9b pour JobPilot

---

## 📋 Pourquoi Qwen ?

- **Déjà installé** (c'est le modèle que vous avez en cours)
- **Bon équilibre précision/vitesse** pour l'analyse de CV
- **Très bon avec le JSON** et les prompts analytiques
- **Idéal pour évaluer offre/CV**

---

## 📥 ÉTAPE 1 : Télécharger Qwen dans Ollama (si ce n'est pas déjà fait)

Ouvrez PowerShell/CMD et tapez :

```powershell
ollama pull qwen3.5:9b
```

Cela télécharge le modèle **instruct** (optimisé pour les tâches d'analyse).

**Taille :** ~8 GB  
**Temps de téléchargement :** ~8-10 minutes selon votre connexion

---

## ✅ ÉTAPE 2 : Vérifier l'installation

```powershell
ollama list
```

Vous devriez voir `qwen3.5:9b` dans la liste avec un statut "ALIVE".

---

## 🎯 ÉTAPE 3 : Tester Qwen

Dans PowerShell, testez avec une question simple :

```powershell
curl http://localhost:11434/api/generate -d '{"model":"qwen3.5:9b","prompt":"Donne-moi un nombre entre 0 et 100.","stream":false}'
```

Vous devriez voir : `"response": "72"` (ou un autre chiffre).

---

## 🎉 ÉTAPE 4 : Utilisation automatique dans JobPilot

Le projet utilise **uniquement Qwen 3.5:9b** avec la configuration suivante :

1. **Téléchargement :** `ollama pull qwen3.5:9b`
2. **Configuration :** déjà faite dans `.env.local` (`OLLAMA_MODEL=qwen3.5:9b`)
3. **Lancement :** `npm run dev`

Et testez une analyse !

---

## 🐛 Dépannage

### Problème : "qwen3.5:9b non trouvé"

```powershell
ollama pull qwen3.5:9b
```

### Problème : Temps de réponse trop long (> 45s)

C'est normal pour un modèle local ! Attendez que l'analyse se termine ou vérifiez :

- Ollama tourne bien (icône dans barre des tâches Windows)
- Le modèle est chargé : `ollama list`

### Problème : "Ollama indisponible"

Vérifiez que Ollama Server tourne :

1. Cliquez sur l'icône Ollama dans la barre des tâches Windows
2. Vérifiez qu'un processus tourne
3. Redémarrez Ollama si nécessaire

---

## 📝 Résumé de la configuration finale

Dans `.env.local` (déjà configuré) :

```bash
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=qwen3.5:9b          # UNIQUEMENT Qwen, pas d'autres modèles
GEMINI_ENVOI=oui                  # Mode test pour voir les prompts en console
```

---

## 📝 Résumé de ce qui existe maintenant dans votre projet :

| Fichier            | Status     | Description                                    |
| ------------------ | ---------- | ---------------------------------------------- |
| `lib/ollama.ts` ✨ | CONFIGURÉ  | Utilise UNIQUEMENT qwen3.5:9b (pas de Mistral) |
| `.env.local` ✍️    | CONFIGURÉ  | `OLLAMA_MODEL=qwen3.5:9b`                      |
| `app/actions.ts`   | COMPATIBLE | Utilise analyseLocalAi() de lib/ollama.ts      |

---

**Prêt à go !** Assurez-vous que Qwen est téléchargé, puis lancez le projet :

```powershell
ollama pull qwen3.5:9b   # Une seule fois seulement
npm run dev              # Lancer le projet
# Puis testez une analyse dans l'interface !
```

🚀 **Votre IA locale Qwen est prête !**
