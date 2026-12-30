import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { after, test } from "node:test";
import { pathToFileURL } from "node:url";

const offerQuery = {
  where() {
    return this;
  },
  firstOrThrow: async () => ({
    id: 1,
    title: "Test",
    company: "Example",
    description: "Synthetic offer",
    analysis: '{"previous":true}',
  }),
  updateAndCount: async () => 1,
};
const db = {
  orm: {
    JobOffer: { where: () => offerQuery },
    CVVersion: { where: () => ({ first: async () => ({ content: "Synthetic CV" }) }) },
  },
};
Object.defineProperty(globalThis, "__analysisActionDb", { value: db });

const mocks: Record<string, string> = {
  "@/lib/db": `
    export const STATUSES = [];
    export const db = globalThis.__analysisActionDb;
  `,
  "next/navigation": "export function redirect(url) { throw new Error(url); }",
  "next/cache": "export function revalidatePath() {}",
  "@/lib/logger":
    "export const logger = { info() {}, debug() {}, trace() {}, warn() {}, error() {} };",
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (mocks[specifier])
      return nextResolve(`data:text/javascript,${encodeURIComponent(mocks[specifier])}`, context);
    if (specifier.startsWith("@/"))
      return nextResolve(pathToFileURL(resolve(`${specifier.slice(2)}.ts`)).href, context);
    return nextResolve(specifier, context);
  },
});
const { runAnalysis } = await import(pathToFileURL(resolve("app", "actions.ts")).href);
const previousModel = process.env.NINE_ROUTER_MODEL;
process.env.NINE_ROUTER_MODEL = "synthetic/analysis-model";
after(() => {
  if (previousModel === undefined) delete process.env.NINE_ROUTER_MODEL;
  else process.env.NINE_ROUTER_MODEL = previousModel;
});

test("invalid or partial analysis responses never overwrite saved analysis or score", async (t) => {
  const update = t.mock.method(offerQuery, "updateAndCount");
  const mocked = t.mock.method(globalThis, "fetch");
  for (const content of ['{"score":42}', "invalid JSON"]) {
    mocked.mock.mockImplementation(async () =>
      Response.json({ choices: [{ message: { content } }] }),
    );
    const form = new FormData();
    form.set("id", "1");
    await assert.rejects(runAnalysis(form), (error: Error) => {
      assert.match(decodeURIComponent(error.message), /erreur=.*analyse valide/);
      return true;
    });
  }
  assert.equal(update.mock.callCount(), 0);
});
