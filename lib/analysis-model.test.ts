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

process.env.OLLAMA_MODEL = "configured-model:latest";
const { analyseLocalAi } = await import(pathToFileURL(resolve("lib", "ollama.ts")).href);
const { Analysis } = await import(pathToFileURL(resolve("lib", "analysis.ts")).href);

const analysis = {
  resume: ["Résumé"],
  experience: "Non précisée",
  seniorite: "Non précisée",
  score: 70,
  justification: "Justification",
  modificationsCV: [],
  scoreApres: 75,
  pointsForts: [],
  lacunes: [],
  incertitudes: [],
};

test("saves the model reported by Ollama rather than one in the generated content", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (_input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
      assert.equal(JSON.parse(String(init?.body)).model, "configured-model:latest");
      return Response.json({
        model: "actual-model:123",
        message: { content: JSON.stringify({ ...analysis, model: 123 }) },
      });
    },
  );

  const saved = JSON.stringify(await analyseLocalAi("offre", "CV"));
  assert.equal(Analysis.parse(JSON.parse(saved)).model, "actual-model:123");
});

test("uses the requested model when Ollama omits its model and for partial results", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ message: { content: '{"score": 42}' } }),
  );
  const saved = JSON.stringify(await analyseLocalAi("offre", "CV"));
  const reloaded = Analysis.parse(JSON.parse(saved));
  assert.equal(reloaded.model, "configured-model:latest");
  assert.equal(reloaded.score, 42);
});

test("loads analyses saved before model metadata existed", () => {
  const reloaded = Analysis.parse(JSON.parse(JSON.stringify(analysis)));
  assert.equal(reloaded.model, undefined);
  assert.equal(reloaded.score, 70);
});

test("preserves the original error when Ollama times out", async (t) => {
  const abortError = new DOMException("Aborted", "AbortError");
  t.mock.method(globalThis, "fetch", async () => {
    throw abortError;
  });

  await assert.rejects(analyseLocalAi("offre", "CV"), (error: Error) => {
    assert.match(error.message, /Timeout après 200s/);
    assert.equal(error.cause, abortError);
    return true;
  });
});
