import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/"))
      return nextResolve(pathToFileURL(resolve(`${specifier.slice(2)}.ts`)).href, context);
    return nextResolve(specifier, context);
  },
});

const { updateSuggestions, readStoredAnalysis } = await import(
  pathToFileURL(resolve("lib", "cv-suggestions.ts")).href
);
const original = {
  model: "test",
  resume: ["Résumé"],
  experience: "",
  seniorite: "",
  score: 50,
  justification: "",
  modificationsCV: [
    { section: "A", avant: "Avant", apres: "Après", raison: "Raison", extra: "conservé" },
    { section: "B", avant: "", apres: "Autre", raison: "" },
  ],
  scoreApres: 60,
  pointsForts: [],
  lacunes: [],
  incertitudes: [],
  extra: { valeur: true },
};

test("saves all suggestions including empty text and preserves other fields", () => {
  const updated = updateSuggestions(JSON.stringify(original), ["", "Nouveau"]);
  assert.ok(updated);
  assert.deepEqual(JSON.parse(updated), {
    ...original,
    modificationsCV: [
      { ...original.modificationsCV[0], apres: "" },
      { ...original.modificationsCV[1], apres: "Nouveau" },
    ],
  });
});

test("rejects malformed or mismatched analyses instead of partially updating them", () => {
  assert.equal(readStoredAnalysis("{"), undefined);
  assert.equal(updateSuggestions(JSON.stringify(original), ["incomplete"]), undefined);
  assert.equal(updateSuggestions('{"modificationsCV":[]}', []), undefined);
});
