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

test("normalizes doubled backslashes before LaTeX commands", async (t) => {
  const document = latex.replace("CV", "\\renewcommand\\labelitemi{bullet}\nCV");
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ message: { content: document.replaceAll("\\", "\\\\") } }),
  );
  assert.equal(await generateCv("", [], ""), document);
});

test("normalizes a doubled command after an already single backslash command", async (t) => {
  const document = latex.replace(
    "CV",
    "\\renewcommand\\labelitemi{bullet}\n\\def\\secondColumn{value}\nCV",
  );
  const response = document
    .replace("\\labelitemi", "\\\\labelitemi")
    .replace("\\secondColumn", "\\\\secondColumn");
  t.mock.method(globalThis, "fetch", async () => Response.json({ message: { content: response } }));
  assert.equal(await generateCv("", [], ""), document);
});

test("preserves line breaks and commands immediately following a line break", async (t) => {
  const document = latex.replace("CV", "First line\\\\\nSecond line\\\\\\textbf{bold}");
  t.mock.method(globalThis, "fetch", async () => Response.json({ message: { content: document } }));
  assert.equal(await generateCv("", [], ""), document);
});

test("converts literal CRLF escape sequences to line breaks without adding blank lines", async (t) => {
  const document = latex.replace("CV", "}%\n2024}}\n\\textbf{CV}");
  const response = document.replace("}%\n", "}%\\r\\n\n").replace("2024}}\n", "2024}}\\r\\n");
  t.mock.method(globalThis, "fetch", async () => Response.json({ message: { content: response } }));
  assert.equal(await generateCv("", [], ""), document);
});

test("rejects incomplete or oversized LaTeX instead of returning a CV", async (t) => {
  const fetchMock = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ message: { content: "Not LaTeX" } }),
  );
  await assert.rejects(generateCv("", [], ""), /LaTeX complet/);
  for (const content of [
    "\\documentclass{article}\\begin{document}unfinished",
    latex.replace("\\begin{document}", ""),
    latex.replace("CV", "x".repeat(500000)),
  ]) {
    fetchMock.mock.mockImplementation(async () => Response.json({ message: { content } }));
    await assert.rejects(generateCv("", [], ""), /LaTeX complet/);
  }
});
