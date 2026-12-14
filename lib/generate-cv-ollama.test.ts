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

const { generateCv } = await import(pathToFileURL(resolve("lib", "generate-cv-ollama.ts")).href);
const latex = "% titre\n\\documentclass{article}\n\\begin{document}\nCV\n\\end{document}";

test("sends the master, suggestions, and contextual offer to local Ollama", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
      assert.equal(input, "http://localhost:11434/api/chat");
      const body = JSON.parse(String(init?.body));
      assert.equal(body.stream, false);
      assert.equal(body.options.num_ctx, 16384);
      assert.match(body.messages[0].content, /sources de vérité/);
      assert.match(body.messages[0].content, /contexte/);
      assert.match(body.messages[0].content, /Master synthetic/);
      assert.match(body.messages[0].content, /Suggestion synthetic/);
      assert.match(body.messages[0].content, /Offer synthetic/);
      return Response.json({ message: { content: `\`\`\`latex\n${latex}\n\`\`\`` } });
    },
  );
  assert.equal(
    await generateCv(
      "Master synthetic",
      [{ section: "A", apres: "Suggestion synthetic" }],
      "Offer synthetic",
    ),
    latex,
  );
});

test("reports a context overflow without exposing Ollama's response", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json(
      { error: "request (17000 tokens) exceeds the available context size (16384 tokens)" },
      { status: 400 },
    ),
  );
  await assert.rejects(generateCv("", [], ""), (error: Error) => {
    assert.match(error.message, /fenêtre de contexte/);
    assert.doesNotMatch(error.message, /17000/);
    return true;
  });
});

test("rejects incomplete, truncated, and unavailable model responses", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ message: { content: "Not LaTeX" } }),
  );
  await assert.rejects(generateCv("", [], ""), /LaTeX complet/);
  fetchMock.mock.mockImplementation(async () =>
    Response.json({ done_reason: "length", message: { content: latex } }),
  );
  await assert.rejects(generateCv("", [], ""), /LaTeX complet/);
  fetchMock.mock.mockImplementation(async () => new Response("", { status: 503 }));
  await assert.rejects(generateCv("", [], ""), /Ollama indisponible/);
  fetchMock.mock.mockImplementation(async () => {
    throw new DOMException("Aborted", "AbortError");
  });
  await assert.rejects(generateCv("", [], ""), /délai de réponse/);
});
