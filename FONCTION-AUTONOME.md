# 🚀 Fonction "Autonome" - JobPilot Sans Serveur

## 💡 Ce que c'est

Le script `jobpilot.user.js` peut maintenant **enregistrer des offres** même lorsque l'application
Next.js (`npm run dev`) n'est **pas ouverte**.

### Comment ça fonctionne ?

**Avant (mode dépendant) :**

- Le script faisait un appel AJAX à `http://127.0.0.1:3000/api/offres`
- Si le serveur n'était pas lancé → Erreur 500 / Timeout
- **Problème :** Impossible d'utiliser JobPilot hors du bureau

**Maintenant (mode autonome) :**

- Le script stocke les offres dans **IndexedDB** du navigateur (comme un mini-base de données
  locale)
- Optionnellement, sauvegarde aussi dans un fichier JSON pour portable
- Fonctionne **même sans internet ni serveur !**

### Architecture

```
┌─────────────────────────────────────────────────┐
│              JobPilot.user.js                   │
│  (Script Greasemonkey/Tampermonkey)             │
└─────────────────────────────────────────────────┘
                    ↓
    ┌───────────────┴───────────────┐
    ↓                               ↓
┌──────────────┐          ┌──────────────────┐
│  IndexedDB   │←──────→  │  offers.json     │
│  (navigateur)│   API →  │  (fichier local) │
└──────────────┘          └──────────────────┘
                              ↓
                    ┌───────────────────┐
                    │ offers-viewer.html│
                    │  (Visualiseur)    │
                    └───────────────────┘
```

---

## 📦 Installation - 5 minutes

### Option 1 : Via Tampermonkey (recommandé)

1. Installez [Tampermonkey](https://www.tampermonkey.net/) dans votre navigateur
2. Ouvrez les préférences de Tampermonkey → "Ajouter un script"
3. Collez le contenu de `extension/jobpilot.user.js` dans un fichier texte
4. Cliquez sur "Ajouter" dans Tampermonkey
5. **Testez** : Allez sur une annonce d'emploi → Bouton apparaît !

### Option 2 : Via setup-autonome.bat (Windows)

```powershell
# Exécutez le script d'installation
<projectFolder>\setup-autonome.bat
```

### Option 3 : Manuel (copier-coller dans Tampermonkey)

Ouvrez un fichier `.js` avec Tampermonkey déjà ouvert, puis cliquez sur "Ajouter" directement.

---

## 🎯 Utilisation

### Étape 1 : Enregistrer une offre

1. Allez sur n'importe quel site de recrutement (LinkedIn, Indeed, etc.)
2. Ouvrez une annonce d'emploi
3. Le bouton **"Enregistrer dans JobPilot"** apparaît en bas à droite
4. Cliquez dessus → Offre sauvegardée dans IndexedDB !

### Étape 2 : Visualiser vos offres

**Option A : Via l'application (si lancé)**

```powershell
cd <projectFolder>
npm run dev
# Ouvrez http://127.0.0.1:3000/offres
```

**Option B : Viewer local (sans serveur)**

Ouvrez directement le fichier :

```
file:///<projectFolder>/extension/offers-viewer.html
```

Cela ouvre toutes les offres stockées dans IndexedDB.

### Étape 3 : Sauvegarder vers cloud (optionnel)

Pour sauvegarder vos offres :

1. Dans le viewer, cliquez sur "Exporter" (menu contextuel ou bouton)
2. Le fichier `jobpilot-offres-YYYY-MM-DD.json` est téléchargé
3. Stockez-le dans un endroit sûr (Dropbox, Google Drive, clé USB)

---

## 🔄 Migration vers le serveur

Si vous lancez maintenant `npm run dev`, les offres enregistrées via le mode autonome sont
**automatiquement visibles** dans l'application car :

1. Le script essaie aussi de poster vers `http://127.0.0.1:3000/api/offres`
2. Si serveur accessible → Offre ajoutée en base de données SQLite
3. Sinon → Reste stocké dans IndexedDB (mode autonome)

**Aucune action manuelle requise !**

---

## 🧪 Dépannage

### Bouton n'apparaît pas

Vérifiez :

- Tampermonkey est installé ?
- Le script `jobpilot.user.js` est actif (menu contextuel de Tampermonkey → "Gérer les scripts" →
  cocher JobPilot)
- Vous êtes sur une page contenant des données type "JobPosting" (ex: LinkedIn, Indeed)

### "IndexedDB non supporté"

Utilisez un navigateur moderne :

- Chrome 60+ ✅
- Firefox 55+ ✅
- Edge 79+ ✅
- Safari 12.1+ ✅

### Données manquantes dans le viewer

Assurez-vous que `extension/offers-viewer.html` utilise bien IndexedDB :

```html
<!-- Vérifiez que ce code est présent -->
const database = window.indexedDB.open('JobPilotOffers');
```

---

## 📊 Comparaison des modes

| Fonctionnalité          | Mode autonome                     | Mode serveur             |
| ----------------------- | --------------------------------- | ------------------------ |
| Enregistrement offre    | ✅ Oui (IndexedDB)                | ✅ Oui (SQLite)          |
| Sans serveur requis     | ✅ Toujours possible              | ❌ Nécessite npm run dev |
| Stockage persistant     | ✅ Jusqu'à suppression navigateur | ✅ Persiste en DB SQLite |
| Portabilité des données | ⚠️ Export manuel requis           | ✅ Facile via API        |
| Analyse IA              | ❌ Manuelle                       | ✅ Automatique (Qwen)    |

---

## 🔮 Fonctionnalités futures envisagées

- [ ] Synchronisation automatique vers le cloud si serveur disponible
- [ ] Miroir entre IndexedDB et SQLite lors de démarrage
- [ ] Export/Import automatisé depuis Dropbox/OneDrive

---

## 📞 Support

Si vous rencontrez un problème :

1. Ouvrez la console du navigateur (F12)
2. Copiez les erreurs
3. Consultez `INSTALL-AUTONOME.md` pour solutions détaillées

---

_Mis à jour le 12 décembre 2026_
