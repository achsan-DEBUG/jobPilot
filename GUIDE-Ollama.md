# 📋 GUIDE RAPIDE - Migration vers Qwen 3.5:9b Local

---

## ✅ Ce qui a déjà été fait

J'ai créé/modifié les fichiers suivants pour vous :

| Fichier           | Action     | Commentaire                     |
| ----------------- | ---------- | ------------------------------- |
| `lib/ollama.ts`   | ✍️ CRÉÉ    | Nouvelle API locale Qwen        |
| `.env.example`    | ✍️ MODIFIÉ | Ajout des variables Ollama      |
| `.env.local`      | ✍️ MODIFIÉ | Configuration par défaut Ollama |
| `lib/db.ts`       | ✍️ MODIFIÉ | Import de analyseLocalAi        |
| `app/actions.ts`  | ✍️ MODIFIÉ | Appel à analyseLocalAi          |
| `README.md`       | ✍️ MODIFIÉ | Instructions mises à jour       |
| `Ollama-Setup.md` | ✍️ CRÉÉ    | Documentation détaillée         |

---

## 🚀 PROCHAINE ÉTAPE - Ce qui vous reste à faire

### Étape 1 : Installer Ollama (si ce n'est pas fait)

**Télécharger :** https://ollama.com/download/windows

**Installer** comme n'importe quelle application Windows.

Laissez les options par défaut.

---

### Étape 2 : Démarrer et installer le modèle Qwen

Dans **PowerShell** ou **CMD** (en tant qu'utilisateur) :

```powershell
# Vérifier que Ollama tourne (vous devriez voir une icône dans la barre des tâches Windows)
ollama list

# Installer Qwen 3.5:9b (premier appel prend ~2-10 minutes)
ollama pull qwen3.5:9b

# Vous pouvez aussi installer d'autres modèles si vous voulez :
ollama pull llama3.2:3b      # Léger, rapide
ollama pull mistral:7b       # Équilibré
ollama pull codestral-latest # Pour le code
```

---

### Étape 3 : Tester que ça fonctionne

Dans PowerShell :

```powershell
# Test simple
curl http://localhost:11434/api/tags
```

Vous devriez voir un JSON avec vos modèles installés.

---

### Étape 4 : Lancer JobPilot

Depuis le dossier `<projectFolder>` :

```powershell
npm install              # Premier appel seulement
npm run setup            # Initialiser la base de données
npm run dev              # Démarrer Next.js
```

Ouvrez : http://127.0.0.1:3000

---

### Étape 5 : Tester l'analyse avec Qwen

1. Allez dans « Mes CV » et importez/éditez votre CV maître
2. Allez dans « Offres » et créez une nouvelle offre
3. Surlignez le texte de l'offre dans la description
4. Cliquez sur « Analyser l'offre »
5. Le terminal affichera le prompt complet envoyé à Qwen

---

## 🔍 Comparaison des performances

| Métrique       | Qwen Local                       | Google Gemini                 |
| -------------- | -------------------------------- | ----------------------------- |
| **Coût**       | 🎉 0€ / mois                     | ~27€/mois (1M requêtes)       |
| **Vie privée** | 💯 Vos données restent chez vous | ⚠️ Google utilise vos données |
| **Latence**    | ~5-15 secondes                   | ~2-5 secondes                 |
| **Limites**    | ~8000 tokens / fenêtre           | Quotas gratuits + payant      |

---

## 🐛 Si Ollama ne fonctionne pas...

### Problème : "Ollama n'est pas installé"

→ Téléchargez et installez depuis https://ollama.com/

### Problème : "qwen3.5:9b non trouvé"

```powershell
ollama pull qwen3.5:9b
```

### Problème : "Ollama n'est pas en cours d'exécution"

→ Redémarrez Ollama (clic droit sur l'icône Windows → Redémarrer)

### Problème : "Timeout après 120 secondes"

→ Vérifiez que le modèle est chargé (`ollama list`) → Attendez quelques secondes au premier appel
(le modèle se charge)

---

## 📊 Fichiers créés/modifiés

Voici ce qui existe maintenant dans votre projet :

```
JobPilot/
├── lib/
│   ├── ollama.ts              ← NOUVELLE : API Qwen local ✨
│   ├── gemini.ts              ← (optionnel, Google cloud)
│   └── db.ts                  ← Import de analyseLocalAi
├── app/
│   ├── actions.ts             ← Utilisation de analyseLocalAi
│   └── ...
├── .env.local                 ← Config par défaut : Ollama + GEMINI_ENVOI=oui
├── .env.example               ← Template avec les deux options
├── README.md                  ← Instructions mises à jour
└── Ollama-Setup.md            ← Documentation complète
```

---

## 🎯 Résumé des variables d'environnement

Fichier `.env.local` :

- `OLLAMA_BASE_URL=http://localhost:11434` → Point de connexion local
- `OLLAMA_MODEL=qwen3.5:9b` → Modèle par défaut
- `GEMINI_ENVOI=oui` → Affiche les prompts dans le terminal (mode test)
- `JOBPILOT_TOKEN=admin1` → Jeton pour l'extension navigateur

Vous pouvez désactiver complètement Gemini en mettant :

- `GEMINI_API_KEY=` (vide, pas de clé = pas d'appel)
- Ou garder `OLLAMA_BASE_URL` vide si vous retournez à Gemini uniquement

---

## 💡 Pour aller plus loin

### Tester Ollama indépendamment

```powershell
# Conversation simple avec Qwen
curl http://localhost:11434/api/chat \
  -d '{"model":"qwen3.5:9b","messages":[{"role":"user","content":"Bonjour!"}],"stream":false}'
```

### Utiliser un modèle différent (optionnel)

Modifiez `OLLAMA_MODEL=qwen3.5:9b` dans `.env.local` vers :

- `llama3.2:3b` → Plus rapide, moins intelligent
- `mistral:7b` → Bon équilibre
- `codestral-latest` → Spécialisé code

---

## ✨ En résumé

Votre projet JobPilot est maintenant prêt à utiliser **Qwen 3.5:9b en local** !

**Prochaine action :**

1. Installez Ollama (si nécessaire)
2. Téléchargez `qwen3.5:9b` avec la commande `ollama pull qwen3.5:9b`
3. Lancez `npm run dev`
4. Testez une analyse d'offre !

**Bonne chance et profitez de JobPilot sans coût mensuel ! 🚀**
