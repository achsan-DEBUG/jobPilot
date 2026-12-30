import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { after, test } from "node:test";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(pathToFileURL(resolve(`${specifier.slice(2)}.ts`)).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { formatOffer } = await import(pathToFileURL(resolve("lib", "format-offer.ts")).href);
const previousModel = process.env.NINE_ROUTER_MODEL;
process.env.NINE_ROUTER_MODEL = "synthetic/format-model";
after(() => {
  if (previousModel === undefined) delete process.env.NINE_ROUTER_MODEL;
  else process.env.NINE_ROUTER_MODEL = previousModel;
});

test("classifies indented original offer lines and formats them without rewriting", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (_input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
      const body = JSON.parse(String(init?.body));
      assert.equal(body.stream, false);
      assert.equal(body.response_format.type, "json_object");
      assert.match(body.messages[0].content, /Mission/);
      return Response.json({
        model: "synthetic/reported-format-model",
        choices: [
          {
            message: {
              content: JSON.stringify({
                lines: [
                  { id: 0, kind: "heading", level: 1 },
                  { id: 1, kind: "bullet" },
                ],
              }),
            },
          },
        ],
      });
    },
  );
  assert.deepEqual(await formatOffer("\tMission\n    Créer des outils."), {
    description: "# Mission\n\n- Créer des outils.",
    model: "synthetic/reported-format-model",
  });
});

test("rejects malformed or incomplete classifications instead of changing the offer", async (t) => {
  const mocked = t.mock.method(globalThis, "fetch", async () =>
    Response.json({ choices: [{ message: { content: '{"lines":[]}' } }] }),
  );
  await assert.rejects(formatOffer("Mission"));
  mocked.mock.mockImplementation(async () =>
    Response.json({ choices: [{ message: { content: "not JSON" } }] }),
  );
  await assert.rejects(formatOffer("Mission"));
});
