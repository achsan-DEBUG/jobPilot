import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(pathToFileURL(resolve(`${specifier.slice(2)}.ts`)).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { formatOfferFromClassification, prepareOfferLines } = await import(
  pathToFileURL(resolve("lib", "offer-format.ts")).href
);
const { formatRawOfferFromClassification } = await import(
  pathToFileURL(resolve("lib", "format-raw-offer.ts")).href
);

test("formats original lines without changing French prose or punctuation", () => {
  const source =
    "Développeur C#\n\nVos missions\nCréer des applications.\nCollaborer avec l’équipe.";
  const result = formatOfferFromClassification(source, [
    { id: 0, kind: "heading", level: 1 },
    { id: 1, kind: "heading", level: 2 },
    { id: 2, kind: "bullet" },
    { id: 3, kind: "bullet" },
  ]);
  assert.equal(
    result,
    "# Développeur C#\n\n## Vos missions\n\n- Créer des applications.\n- Collaborer avec l’équipe.",
  );
});

test("retains existing inline formatting and link targets while changing lists", () => {
  const source = "## Équipe\n\n- **Solide** expérience\n- [Postuler](https://example.com)";
  const result = formatOfferFromClassification(source, [
    { id: 0, kind: "heading", level: 2 },
    { id: 1, kind: "numbered" },
    { id: 2, kind: "numbered" },
  ]);
  assert.equal(result, "## Équipe\n\n1. **Solide** expérience\n1. [Postuler](https://example.com)");
});

test("uses model-selected heading levels and rejects missing or invalid levels", () => {
  const source = "Titre\nSection\nSous-section";
  assert.equal(
    formatOfferFromClassification(source, [
      { id: 0, kind: "heading", level: 1 },
      { id: 1, kind: "heading", level: 2 },
      { id: 2, kind: "heading", level: 3 },
    ]),
    "# Titre\n\n## Section\n\n### Sous-section",
  );
  for (const choice of [
    { id: 0, kind: "heading" },
    { id: 0, kind: "heading", level: 0 },
    { id: 0, kind: "heading", level: 7 },
    { id: 0, kind: "paragraph", level: 2 },
  ]) {
    assert.throws(() => formatOfferFromClassification("Titre", [choice]));
  }
});

test("rejects omitted, reordered, duplicated, and unknown model classifications", () => {
  const source = "Un\nDeux";
  for (const choices of [
    [{ id: 0, kind: "paragraph" }],
    [
      { id: 1, kind: "paragraph" },
      { id: 0, kind: "paragraph" },
    ],
    [
      { id: 0, kind: "paragraph" },
      { id: 0, kind: "paragraph" },
    ],
    [
      { id: 0, kind: "paragraph" },
      { id: 1, kind: "rewrite" },
    ],
  ]) {
    assert.throws(() => formatOfferFromClassification(source, choices));
  }
});

test("rejects output that changes Markdown interpretation or cannot fit", () => {
  assert.throws(() =>
    formatOfferFromClassification("Une ligne\n---", [
      { id: 0, kind: "paragraph" },
      { id: 1, kind: "bullet" },
    ]),
  );
  assert.throws(() =>
    formatOfferFromClassification("a".repeat(30000), [{ id: 0, kind: "heading", level: 1 }]),
  );
});

test("rejects unsupported Markdown and empty input without returning a proposal", () => {
  assert.throws(() => prepareOfferLines(""));
  assert.throws(() => prepareOfferLines("```js\nalert(1)\n```"));
  assert.throws(() => prepareOfferLines("![image](https://example.com/p.png)"));
});

test("formats raw offer lines with leading tabs or indentation", () => {
  const source = "\tVos missions\n    Créer des outils.\n\tCollaborer avec l’équipe.";
  const lines = prepareOfferLines(source);
  assert.deepEqual(
    lines.map(({ text }: { text: string }) => text),
    ["Vos missions", "Créer des outils.", "Collaborer avec l’équipe."],
  );
  const result = formatRawOfferFromClassification(source, [
    { id: 0, kind: "heading", level: 1 },
    { id: 1, kind: "bullet" },
    { id: 2, kind: "bullet" },
  ]);
  assert.equal(result, "# Vos missions\n\n- Créer des outils.\n- Collaborer avec l’équipe.");
});
