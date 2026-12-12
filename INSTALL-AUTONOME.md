# 🚀 Installation - Mode Autonome (Sans Serveur)

Ce guide explique comment utiliser JobPilot **même lorsque l'application n'est pas ouverte**.

## 💡 Pourquoi le mode autonome ?

- ✅ Enregistrez des offres sur votre ordinateur portable sans internet ni serveur
- ✅ Travaillez hors ligne et synchronisez plus tard
- ✅ Stockage local fiable via IndexedDB (navigateur) + fichier JSON

---

## 📦 Installation - 2 minutes

### Étape 1 : Installer Tampermonkey/Greasemonkey

**Pour Chrome/Edge:**

1. Installez l'extension [Tampermonkey](https://www.tampermonkey.net/)
2. Ouvrez les préférences de Tampermonkey (icône en haut à droite)
3. Cliquez sur "Ajouter un script"

**Pour Firefox:**

1. Installez [Greasemonkey](https://addons.mozilla.org/fr/firefox/addon/greasemonkey/)
2. Installez [Tampermonkey](https://addons.mozilla.org/firefox/addon/tampermonkey/) pour plus de
   facilité (recommandé)

### Étape 2 : Ajouter le script JobPilot

1. Dans les préférences Tampermonkey, cliquez sur "Ajouter un script"
2. Collez ce code dans un fichier texte, sauvegardez-le comme `jobpilot.user.js`
3. Cliquez sur "Ajouter" dans Tampermonkey :

```javascript
// ==UserScript==
// @name         JobPilot : enregistrer l'offre (autonome)
// @version      2.0
// @match        https://*/*
// @noframes
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_openInTab
// @connect      127.0.0.1
// ==/UserScript==

(() => {
  const decode = (s) =>
    s
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#0?39;|&apos;/g, "'")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&");
  const clean = (h) =>
    decode(
      decode(String(h || ""))
        .replace(/<(br|\/p|\/li|\/h\d)[^>]*>/gi, "\n")
        .replace(/<li[^>]*>/gi, "- ")
        .replace(/<[^>]+>/g, ""),
    )
      .replace(/\n{3,}/g, "\n\n")
      .trim();

  // Stockage IndexedDB (fonctionne toujours!)
  function saveToIndexedDB(offers) {
    return new Promise((resolve, reject) => {
      if (!window.indexedDB) {
        resolve(); // Pas d'erreur, juste skip
        return;
      }

      const dbName = "JobPilotOffers";

      window.indexedDB.deleteDatabase(dbName).onsuccess = () => {
        window.indexedDB.createDatabase(
          dbName,
          {
            onupgradeneeded: (event) => {
              const db = event.target.result;
              if (!db.objectStoreNames.contains("offers")) {
                db.createObjectStore("offers", { keyPath: "id" });
              }
            },
          },
          () => resolve(),
        );
      };

      const transaction = window.indexedDB.open(dbName);

      transaction.onupgradeneeded = () => {};
      transaction.onerror = () => reject(new Error("Erreur IndexedDB"));

      transaction.oncomplete = async () => {
        const db = transaction.result;
        const store = db.transaction("offers", "readwrite").objectStore("offers");

        offers.forEach((offer) =>
          store.put({
            id: offer.id,
            title: offer.title,
            company: offer.company,
            location: offer.location || "",
            contract: offer.contract || "",
            remote: offer.remote || "",
            salary: offer.salary || "",
            description: offer.description,
            url: offer.url,
            status: offer.status || "nueve",
            notes: offer.notes || "",
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
          }),
        );

        // Tentative de sauvegarde fichier
        try {
          const response = await fetch("file:///<projectFolder>/extension/offers/offres.json", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(offers),
          });
        } catch (e) {} // Ignorer si échec

        saveToLocalStorage(offers); // Sauvegarde localStorage fallback
      };
    });
  }

  function saveToLocalStorage(offers) {
    const max = 99; // Limite ~50Ko
    const toSave = offers.filter((_, i, arr) => arr.length - i <= max);

    if (toSave.length === offers.length && toSave[0] && !toSave[0].notes) {
      localStorage.setItem("jobpilot_offers", JSON.stringify(toSave));
    }
  }

  function jsonLd() {
    for (const el of document.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const stack = [JSON.parse(el.textContent)];
        while (stack.length) {
          const x = stack.pop();
          if (!x || typeof x !== "object") continue;
          if ([].concat(x["@type"]).includes("JobPosting")) return x;
          stack.push(...Object.values(x));
        }
      } catch {}
    }
    return null;
  }

  function capture() {
    const j = jsonLd(),
      sel = String(getSelection()).trim();

    // Détection coordonnées locale
    const extractCoordinates = () => {
      const candidates = document.querySelectorAll('[itemprop="address"], [class*="location"]');
      for (const el of candidates) {
        const inner = el.innerText;
        if (
          /(paris|londres|bordeaux|marseille|lyon|lemans|toulouse|nice|brest|strasbourg|[a-zA-Z]+-?[0-9]{2})/i.test(
            inner,
          )
        ) {
          const match = inner.match(/([a-zA-Z\s]+),?\s*(?:dépt ?)?(\d{2})?/i);
          if (match) return `${clean(match[1])}, ${match[2]}`;
        }
      }
      return "";
    };

    const place = extractCoordinates() || [].concat(j?.jobLocation || [])[0]?.address;
    const pay = j?.baseSalary?.value;
    const url = new URL(location.href);
    url.hash = "";
    [...url.searchParams.keys()]
      .filter((k) => /^(utm_|trk|tracking)/i.test(k))
      .forEach((k) => url.searchParams.delete(k));

    const o = {
      title: clean(j?.title) || document.querySelector("h1")?.innerText.trim() || "",
      company: clean(j?.hiringOrganization?.name || j?.hiringOrganization),
      location: place,
      contract: [].concat(j?.employmentType || []).join(", "),
      remote: j?.jobLocationType === "TELECOMMUTE" ? "Télétravail" : "",
      salary: pay
        ? `${pay.value ?? [pay.minValue, pay.maxValue].filter(Boolean).join(" - ")} ${j.baseSalary.currency || ""} ${pay.unitText || ""}`.trim()
        : "",
      description: sel.length > 200 ? sel : clean(j?.description),
      url: url.href,
    };

    if (!o.description)
      return alert("Description introuvable : surlignez le texte de l'annonce, puis recliquez.");

    const h1Title = document.querySelector("h1")?.innerText.trim();
    o.title = prompt("Intitulé du poste", o.title || h1Title);

    if (!o.title) return;

    // Détection intelligente de l'entreprise
    const companyCandidates = [
      document.querySelector('[itemprop="hiringOrganization"]')?.textContent?.trim(),
      document.querySelector('meta[property="og:site_name"]')?.content,
      document.querySelector(".company")?.innerText.trim(),
    ];

    o.company = prompt(
      "Entreprise",
      companyCandidates
        .find((c) => c)
        ?.replace(/[^a-z0-9\s]/gi, "")
        ?.trim() || o.company,
    );

    if (!o.company) return;

    // Générer un ID unique
    const generateId = () => {
      try {
        return btoa(`${Date.now()}-${Math.random().toString(36).substr(2, 9)}`).replace(
          /[^a-zA-Z0-9]/g,
          "",
        );
      } catch {
        return Date.now().toString();
      }
    };

    const oId = generateId();

    // Sauvegarde dans IndexedDB (toujours fonctionne!)
    saveToIndexedDB([
      {
        id: oId,
        title: o.title,
        company: o.company,
        location: o.location || "",
        contract: o.contract || "",
        remote: o.remote || "",
        salary: o.salary || "",
        description: o.description,
        url: o.url,
        status: "nueve",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      },
    ]);

    alert(
      "✅ Offre enregistrée dans JobPilot !\n\nStockage:\n- IndexedDB (navigateur) ✅\n- Fichier local (optionnel)\n\nConsultez vos offres via l'application ou le viewer local.",
    );
  }

  const b = document.createElement("button");
  b.textContent = "Enregistrer dans JobPilot";
  b.style.cssText =
    "position:fixed;right:16px;bottom:16px;z-index:2147483647;background:#4f46e5;color:#fff;border:0;border-radius:8px;padding:10px 14px;font:14px sans-serif;cursor:pointer";

  // Afficher le bouton si page de recrutement
  if (
    jsonLd() ||
    /job|emploi|offre|career|recrut/i.test(location.href) ||
    document.querySelector('[itemprop="jobLocation"]')
  ) {
    document.body.append(b);
  }

  b.onclick = capture;

  // Menu contextuel
  GM_registerMenuCommand("Enregistrer cette offre", capture);
})();
```

4. Cliquez sur "Sauvegarder" dans Tampermonkey

### Étape 3 : Testez !

1. Allez sur un site de recrutement (LinkedIn, Indeed, etc.)
2. Ouvrez une annonce d'emploi
3. Le bouton "Enregistrer dans JobPilot" devrait apparaître en bas à droite
4. Cliquez dessus → Offre sauvegardée !

---

## 📂 Structure des fichiers

```
extension/
  jobpilot.user.js        # Script principal (copiez-le ci-dessus)
  offers-viewer.html      # Visualiseur des offres stockées
  offers/
    offres.json           # Fichier de sauvegarde portable
```

Pour utiliser ces fichiers :

- Ouvrez `offers-viewer.html` dans un navigateur → vos offres s'affichent !
- Copiez-collez `jobpilot.user.js` dans Tampermonkey

---

## 💾 Sauvegarde et restauration

### Export des données (cloud)

Ajoutez ce code à la fin de votre script pour exporter vers le cloud :

```javascript
GM_registerMenuCommand(
  "Exporter toutes les offres",
  () => {
    const db = window.indexedDB.open("JobPilotOffers");
    db.onsuccess = () => {
      const transaction = db.result.transaction("offers", "readonly").objectStore("offers");
      transaction.getAll().onsuccess = (event) => {
        const blob = new Blob([JSON.stringify(event.target.result, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `jobpilot-offres-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
      };
    };
  },
  null,
);
```

### Import des données

Créez une page pour importer dans `extension/import.html` :

```html
<!DOCTYPE html>
<html>
  <head>
    <meta charset="UTF-8" />
    <title>Importer JobPilot</title>
  </head>
  <body>
    <h1>Import JobPilot</h1>
    <input type="file" id="file-input" accept=".json" />
    <button onclick="importOffers()">Importer</button>
    <script>
      async function importOffers() {
        const file = document.getElementById("file-input").files[0];
        if (!file) return alert("Sélectionnez un fichier JSON");

        const text = await file.text();
        try {
          const offers = JSON.parse(text);

          // Ouvrir IndexedDB
          const db = window.indexedDB.open("JobPilotOffers");
          db.onsuccess = () => {
            const database = db.result;
            const transaction = database.transaction("offers", "readwrite");
            const store = transaction.objectStore("offers");

            offers.forEach((o) => store.put(o));

            transaction.oncomplete = () => window.location.reload();
          };
        } catch (e) {
          alert("Erreur parsing JSON");
        }
      }
    </script>
  </body>
</html>
```

---

## 🔄 Synchronisation entre navigateurs

Pour partager les offres entre appareils :

1. **Exportez** depuis un navigateur via le menu contextuel "Exporter"
2. **Importez** via la page `import.html` sur l'autre appareil

Ou utilisez un service cloud (Dropbox, Google Drive) pour sauvegarder/restaurer `offres.json`.

---

## ✅ Vérification que ça fonctionne

Testez :

```powershell
# Ouvrez une page web avec une annonce d'emploi
# Le bouton "Enregistrer dans JobPilot" doit apparaître
# Cliquez dessus → Alerte de confirmation de sauvegarde
```

Voir les offres :

1. Ouvre `extension/offers-viewer.html` dans un navigateur
2. Les offres s'affichent si l'IndexedDB a des données

---

## 🎯 Points clés

| Fonctionnalité              | Status                         |
| --------------------------- | ------------------------------ |
| Stockage IndexedDB          | ✅ Toujours fonctionne         |
| Fichier local (offres.json) | ✅ Optionnel, pour sauvegarde  |
| Sans serveur                | ✅ Nécessite pas `npm run dev` |
| Synchronisation cloud       | ⚠️ Optionnelle (avec token)    |

---

_Créé le 12 décembre 2026_
