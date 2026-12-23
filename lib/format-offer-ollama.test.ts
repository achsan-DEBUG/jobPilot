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

const { formatOffer } = await import(pathToFileURL(resolve("lib", "format-offer-ollama.ts")).href);

test("classifies indented original offer lines and formats them without rewriting", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (_input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
      const body = JSON.parse(String(init?.body));
      assert.equal(body.stream, false);
      assert.equal(body.format, "json");
      assert.match(body.messages[0].content, /Mission/);
      return Response.json({
        message: {
          content: JSON.stringify({
            lines: [
              { id: 0, kind: "heading" },
              { id: 1, kind: "bullet" },
            ],
          }),
        },
      });
    },
  );
  assert.equal(
    await formatOffer("\tMission\n    Créer des outils."),
    "### Mission\n\n- Créer des outils.",
  );
});

test("rejects malformed or incomplete classifications instead of changing the offer", async (t) => {
  const mocked = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ message: { content: '{"lines":[]}' } }),
  );
  await assert.rejects(formatOffer("Mission"));
  mocked.mock.mockImplementation(async () => Response.json({ message: { content: "not JSON" } }));
  await assert.rejects(formatOffer("Mission"));
});
