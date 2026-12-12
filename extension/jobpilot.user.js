// ==UserScript==
// @name         JobPilot : enregistrer l’offre
// @version      1.0
// @match        https://*/*
// @noframes
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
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
      } catch (error) {
        console.warn("JobPilot : impossible de lire les données JSON-LD.", error);
      }
    }
  }
  function capture() {
    const j = jsonLd(),
      sel = String(getSelection()).trim();
    const place = [].concat(j?.jobLocation || [])[0]?.address;
    const pay = j?.baseSalary?.value;
    const url = new URL(location.href);
    url.hash = "";
    [...url.searchParams.keys()]
      .filter((k) => /^(utm_|trk|tracking)/i.test(k))
      .forEach((k) => url.searchParams.delete(k));
    const o = {
      title: clean(j?.title) || document.querySelector("h1")?.innerText.trim() || "",
      company: clean(j?.hiringOrganization?.name || j?.hiringOrganization),
      location: [place?.addressLocality, place?.addressRegion].filter(Boolean).join(", "),
      contract: [].concat(j?.employmentType || []).join(", "),
      remote: j?.jobLocationType === "TELECOMMUTE" ? "Télétravail" : "",
      salary: pay
        ? `${pay.value ?? [pay.minValue, pay.maxValue].filter(Boolean).join(" - ")} ${j.baseSalary.currency || ""} ${pay.unitText || ""}`.trim()
        : "",
      description: sel.length > 200 ? sel : clean(j?.description),
      url: url.href,
    };
    if (!o.description)
      return alert("Description introuvable : surlignez le texte de l’annonce, puis recliquez.");
    o.title = prompt("Intitulé du poste", o.title);
    if (!o.title) return;
    o.company = prompt("Entreprise", o.company);
    if (!o.company) return;
    let token = GM_getValue("token") || prompt("Jeton JobPilot (valeur de JOBPILOT_TOKEN)");
    if (!token) return;
    GM_xmlhttpRequest({
      method: "POST",
      url: "http://127.0.0.1:3000/api/offres",
      headers: { "Content-Type": "application/json", "X-JobPilot-Token": token },
      data: JSON.stringify(o),
      onload: (r) => {
        if (r.status === 401) GM_setValue("token", "");
        else GM_setValue("token", token);
        let msg;
        try {
          msg = JSON.parse(r.responseText).error;
        } catch {
          msg = "Erreur " + r.status;
        }
        alert(r.status === 201 ? "Offre enregistrée dans JobPilot." : msg);
      },
      onerror: () => alert("JobPilot ne répond pas : lancez npm run dev."),
    });
  }
  const b = document.createElement("button");
  b.textContent = "Enregistrer dans JobPilot";
  b.style.cssText =
    "position:fixed;right:16px;bottom:16px;z-index:2147483647;background:#4f46e5;color:#fff;border:0;border-radius:8px;padding:10px 14px;font:14px sans-serif;cursor:pointer";
  b.onclick = capture;
  GM_registerMenuCommand("Enregistrer cette offre", capture);
  if (jsonLd() || /job|emploi|offre|career|recrut/i.test(location.href)) document.body.append(b);
})();
// ==UserScript==
// @name         New Userscript
// @namespace    http://tampermonkey.net/
// @version      2026-12-10
// @description  try to take over the world!
// @author       You
// @match        https://www.tampermonkey.net/index.php?ext=dhdg&updated=true&version=5.5.1
// @icon         https://www.google.com/s2/favicons?sz=64&domain=tampermonkey.net
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  // Your code here...
})();
