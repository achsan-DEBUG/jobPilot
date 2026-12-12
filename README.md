# JobPilot - Gestionnaire de candidatures intelligent

Dans le terminal VS Code, depuis le dossier JobPilot :

    npm install
    copy .env.example .env.local
    npm run setup
    npm run dev

Ouvrir http://127.0.0.1:3000.

## 🤖 Configuration de l'IA - Option Gratuite (Recommandée)

### Mode 1 : Ollama Local avec Qwen 3.5:9b

**Installation :**
```powershell
ollama pull qwen3.5:9b          # Télécharge le modèle (8-10 min la première fois)
```

**Configuration automatique :** Les fichiers sont déjà configurés ! Après avoir téléchargé Qwen :

    npm run dev

Le projet utilise Qwen 3.5:9b pour analyser les offres et CV.

### 🌐 Fonctionne avec le Greasemonkey - Stockage Autonome !

Le script `jobpilot.user.js` fonctionne **même sans l'application lancée** :

- ✅ Stocke les offres dans IndexedDB (navigateur)
- ✅ Sauvegarde dans fichier local (`extension/offers/offres.json`)
- ✅ Visualisez vos offres via `extension/offers-viewer.html`
- ✅ Compatible avec n'importe quel site de recrutement !

Voir [`INSTALL-MISTRAL.md`](./INSTALL-MISTRAL.md) pour installation du Greasemonkey.

### Mode 2 : Google Gemini Cloud (optionnel - payant après usage gratuit)

Obtenez une clé sur https://aistudio.google.com/api-keys et collez dans `.env.local`.
⚠️ Attention : vos données sont utilisées par Google pour entraîner leurs modèles.

---

## 📖 Documentation complète

- [`INSTALL-QWEN.md`](./INSTALL-QWEN.md) → Installation Greasemonkey + Greasyfork + guide complet (inclut configuration Qwen autonome)
- [`Ollama-Setup.md`](./Ollama-Setup.md) → Configuration Ollama pas à pas
- [`SUMMARY-QWEN.md`](./SUMMARY-QWEN.md) → Résumé configuration finale Qwen
