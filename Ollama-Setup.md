# 🚀 Configuration d'Ollama avec Qwen 3.5:9b

## ✅ Vérification préalable

Avant de commencer, assurez-vous que :

1. **Node.js** est installé sur votre Windows (vérifiez avec `node --version`)
2. **Ollama** est installé et Ollama Serveur tourne en arrière-plan

## 📥 Installation d'Ollama (si nécessaire)

### Téléchargement

- Rendez-vous sur : https://ollama.com/download/windows
- Exécutez l'installateur
- Laissez les options par défaut

### Démarrage automatique

Ollama démarre automatiquement après installation. Pour vérifier qu'il tourne :

```powershell
# Ouvrez PowerShell et tapez :
ollama list
```

Vous devriez voir la liste des modèles installés.

## 🧠 Installation du modèle Qwen 3.5:9b

Dans PowerShell ou CMD, exécutez :

```powershell
ollama pull qwen3.5:9b
```

Le premier téléchargement prend 2-10 minutes (selon votre connexion internet). Après cela, les
appels sont locaux et rapides.

### Vérification du modèle

```powershell
ollama list
```

Vous devriez voir `qwen3.5:9b` dans la liste avec une taille d'environ 4.7 GB.

## 📝 Configuration des fichiers

J'ai déjà créé/modifié les fichiers suivants pour vous :

1. ✅ **lib/ollama.ts** - Nouvelle API locale Qwen
2. ✅ **.env.example** - Template de configuration
3. ✅ **.env.local** - Votre configuration active
4. ✅ **lib/db.ts** - Import de analyseLocalAi
5. ✅ **app/actions.ts** - Utilisation de analyseLocalAi

## 🎯 Étapes pour utiliser JobPilot avec Ollama

### 1️⃣ Installer les dépendances Node.js

```powershell
npm install
```

### 2️⃣ Vérifier que Ollama tourne

Ouvrez PowerShell et tapez :

```powershell
ollama list
```

Vous devriez voir `qwen3.5:9b` dans la liste.

### 3️⃣ Lancer la migration de base de données

```powershell
npm run setup
```

### 4️⃣ Démarrer le projet

```powershell
npm run dev
```

### 5️⃣ Ouvrir le navigateur

Accédez à : http://127.0.0.1:3000

## 🔍 Tester que Ollama fonctionne

Pour tester que l'API locale répond, ouvrez un terminal PowerShell dans `<projectFolder>` et tapez :

```powershell
# Test simple d'appel à Ollama
curl http://localhost:11434/api/tags
```

Vous devriez voir une réponse JSON avec vos modèles installés.

## 📊 Comparaison des temps de réponse

| Méthode                 | Temps moyen    | Coût mensuel       |
| ----------------------- | -------------- | ------------------ |
| **Qwen local (Ollama)** | ~5-15 secondes | ⭐ Gratuit !       |
| Google Gemini           | ~2-5 secondes  | ~0.46$ / 1M tokens |

## 🐛 Dépannage

### Problème : "Ollama indisponible"

1. Vérifiez que Ollama tourne : ouvrez l'application Ollama et vérifiez qu'il n'y a pas d'erreur
2. Testez la connexion : `curl http://localhost:11434/api/tags`
3. Si besoin, redémarrez Ollama (clic droit sur l'icône dans la barre des tâches)

### Problème : "qwen3.5:9b n'est pas trouvé"

```powershell
ollama pull qwen3.5:9b
```

### Problème : Temps de réponse très long (> 2 minutes)

Ollama pourrait être en train de charger le modèle au premier appel. C'est normal ! Attendez
quelques secondes avant d'essayer à nouveau.

## 💡 Configuration recommandée

Pour optimiser les performances, vous pouvez ajuster ces paramètres dans `lib/ollama.ts` :

```typescript
options: {
  temperature: 0.3,    // Créeatif (0.7) ou précis (0.1-0.3) ? Utilisez 0.3 pour l'analyse de CV
  top_p: 0.9           // Focus de probabilité (1.0 = tout, 0.5 = restrictif)
}
```

## 🎉 Prêt !

Votre projet JobPilot utilise maintenant Qwen 3.5:9b en local, **sans coût mensuel** et **pour vos
données personnelles**.

---

Besoin d'aide ? Vérifiez le terminal : quand vous lancez une analyse, vous verrez le prompt complet
dans la console.
