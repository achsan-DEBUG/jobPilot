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

const { analyseLocalAi } = await import(
  pathToFileURL(resolve("lib", "analyze-offer-ollama.ts")).href
);
const { Analysis } = await import(pathToFileURL(resolve("lib", "analysis.ts")).href);
const { localAiModel } = await import(pathToFileURL(resolve("lib", "ollama-client.ts")).href);
const { logger } = await import(pathToFileURL(resolve("lib", "logger.ts")).href);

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
      const request = JSON.parse(String(init?.body));
      assert.equal(request.model, localAiModel);
      assert.equal(request.format, "json");
      return Response.json({
        model: "actual-model:123",
        message: { content: JSON.stringify({ ...analysis, model: 123 }) },
      });
    },
  );

  const saved = JSON.stringify(await analyseLocalAi("offre", "CV"));
  assert.equal(Analysis.parse(JSON.parse(saved)).model, "actual-model:123");
});

test("uses the requested model when Ollama omits its model", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ message: { content: JSON.stringify(analysis) } }),
  );
  const saved = JSON.stringify(await analyseLocalAi("offre", "CV"));
  const reloaded = Analysis.parse(JSON.parse(saved));
  assert.equal(reloaded.model, localAiModel);
  assert.equal(reloaded.score, 70);
});

test("loads analyses saved before model metadata existed", () => {
  const reloaded = Analysis.parse(JSON.parse(JSON.stringify(analysis)));
  assert.equal(reloaded.model, undefined);
  assert.equal(reloaded.score, 70);
});

test("rejects partial and malformed analyses without fabricating a score or logging content", async (t) => {
  const trace = t.mock.method(logger, "trace", () => undefined);
  const warn = t.mock.method(logger, "warn", () => undefined);
  const debug = t.mock.method(logger, "debug", () => undefined);
  const sensitive = "synthetic-private-marker";
  const mocked = t.mock.method(globalThis, "fetch");
  for (const content of ['{"score": 42}', sensitive, JSON.stringify({ ...analysis, score: -1 })]) {
    mocked.mock.mockImplementation(async () => Response.json({ message: { content } }));
    await assert.rejects(analyseLocalAi("offre", sensitive), /analyse valide/);
  }
  mocked.mock.mockImplementation(async () =>
    Response.json({
      message: { content: JSON.stringify({ ...analysis, justification: sensitive }) },
    }),
  );
  assert.equal((await analyseLocalAi("offre", sensitive)).justification, sensitive);
  assert.equal(warn.mock.callCount(), 3);
  const loggedArguments = [...trace.mock.calls, ...warn.mock.calls, ...debug.mock.calls].flatMap(
    ({ arguments: args }) => args,
  );
  assert.equal(
    loggedArguments.some(
      (argument) => typeof argument === "string" && argument.includes(sensitive),
    ),
    false,
  );
});
