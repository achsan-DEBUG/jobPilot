import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const analysis = JSON.stringify({
  resume: [],
  experience: "",
  seniorite: "",
  score: 50,
  justification: "",
  modificationsCV: [
    { section: "A", avant: "", apres: "Saved", raison: "" },
    { section: "B", avant: "", apres: "", raison: "" },
  ],
  scoreApres: 60,
  pointsForts: [],
  lacunes: [],
  incertitudes: [],
});
const offer = { id: 1, title: "Test", company: "Example", analysis, description: "Context" };
const master = { id: 2, isMaster: true, content: "Master" };
const created: { name: string; content: string; offerId: number }[] = [];
const state = { offer: { ...offer }, master: { ...master }, deleted: false };
const jobOffer = {
  where: (filter: { id: number; analysis?: string }) => ({
    first: async () =>
      filter.id === state.offer.id &&
      (filter.analysis === undefined || filter.analysis === state.offer.analysis)
        ? { ...state.offer }
        : null,
    updateAndCount: async (data: { analysis: string }) => {
      if (filter.id !== state.offer.id || filter.analysis !== state.offer.analysis) return 0;
      state.offer.analysis = data.analysis;
      return 1;
    },
  }),
};
const cvVersion = {
  where: (filter: { id?: number; isMaster?: boolean; offerId?: number }) => ({
    first: async () =>
      (filter.id === undefined || filter.id === state.master.id) &&
      (filter.isMaster === undefined || filter.isMaster === state.master.isMaster)
        ? { ...state.master }
        : null,
    deleteAndCount: async () => {
      if (filter.id !== 3 || filter.offerId !== 1 || filter.isMaster !== false || state.deleted)
        return 0;
      state.deleted = true;
      return 1;
    },
  }),
  create: async (data: { name: string; content: string; offerId: number }) => {
    created.push(data);
  },
};
const tx = { orm: { JobOffer: jobOffer, CVVersion: cvVersion } };
const fakeDb = {
  orm: tx.orm,
  transaction: async (callback: (database: typeof tx) => Promise<boolean>) => callback(tx),
};
const generator = {
  generate: async (
    _master: string,
    _suggestions: { section: string; apres: string }[],
    _description: string,
  ) => ({ content: "Synthetic LaTeX", model: "synthetic/cv-model" }),
};
Object.defineProperty(globalThis, "__offerCvDb", { value: fakeDb });
Object.defineProperty(globalThis, "__offerCvGenerator", { value: generator });

const mocks: Record<string, string> = {
  "@/lib/db": "export const db = globalThis.__offerCvDb;",
  "@/lib/generate-cv":
    "export const generateCv = (...args) => globalThis.__offerCvGenerator.generate(...args);",
  "@/lib/logger": "export const logger = { debug() {}, trace() {}, warn() {}, error() {} };",
  "@/lib/cv-render": "export async function pruneCvPdfs() {}",
  "next/cache": "export function revalidatePath() {}",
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
const { saveSuggestions, generateOfferCv, deleteOfferCv } = await import(
  pathToFileURL(resolve("app", "offres", "[id]", "actions.ts")).href
);
const { LlmError } = await import(pathToFileURL(resolve("lib", "llm-client.ts")).href);

test("saves all suggestions atomically and rejects stale analysis", async () => {
  state.offer = { ...offer };
  const saved = await saveSuggestions({ id: 1, expected: analysis, suggestions: ["", "Changed"] });
  assert.ok(saved.analysis);
  assert.equal(JSON.parse(state.offer.analysis).modificationsCV[1].apres, "Changed");
  const stale = await saveSuggestions({ id: 1, expected: analysis, suggestions: ["Lost", ""] });
  assert.match(stale.error ?? "", /changé/);
  assert.equal(state.offer.analysis, saved.analysis);
});

test("generates one linked CV from saved nonempty suggestions", async (t) => {
  state.offer = { ...offer };
  state.master = { ...master };
  created.length = 0;
  t.mock.method(
    generator,
    "generate",
    async (cv: string, suggestions: { section: string; apres: string }[], description: string) => {
      assert.equal(cv, "Master");
      assert.deepEqual(suggestions, [{ section: "A", apres: "Saved" }]);
      assert.equal(description, "Context");
      return { content: "Synthetic LaTeX", model: "synthetic/actual-cv-model" };
    },
  );
  assert.deepEqual(await generateOfferCv({ id: 1, expected: analysis }), {
    model: "synthetic/actual-cv-model",
  });
  assert.equal(created.length, 1);
  assert.equal(created[0].offerId, 1);
  assert.equal(created[0].content, "Synthetic LaTeX");
});

test("does not create a CV if inputs change during generation", async (t) => {
  state.offer = { ...offer };
  created.length = 0;
  t.mock.method(generator, "generate", async () => {
    state.offer.description = "Changed";
    return { content: "Synthetic LaTeX", model: "synthetic/cv-model" };
  });
  const result = await generateOfferCv({ id: 1, expected: analysis });
  assert.match(result.error ?? "", /changé/);
  assert.equal(created.length, 0);
});

test("does not call the language model when all saved suggestions are empty", async (t) => {
  const parsed = JSON.parse(analysis);
  parsed.modificationsCV[0].apres = "";
  const empty = JSON.stringify(parsed);
  state.offer = { ...offer, analysis: empty };
  created.length = 0;
  const generate = t.mock.method(generator, "generate");
  const result = await generateOfferCv({ id: 1, expected: empty });
  assert.match(result.error ?? "", /suggestion non vide/);
  assert.equal(generate.mock.callCount(), 0);
  assert.equal(created.length, 0);
});

test("reports a context overflow without creating a CV", async (t) => {
  state.offer = { ...offer };
  created.length = 0;
  t.mock.method(generator, "generate", async () => {
    throw new LlmError(
      "Les données dépassent la fenêtre de contexte du modèle. Réduisez la description ou les suggestions avant de réessayer.",
    );
  });
  const result = await generateOfferCv({ id: 1, expected: analysis });
  assert.match(result.error ?? "", /fenêtre de contexte/);
  assert.equal(created.length, 0);
});

test("only deletes a non-master CV linked to the requested offer", async () => {
  state.deleted = false;
  assert.ok((await deleteOfferCv({ id: 3, offerId: 99 })).error);
  assert.equal(state.deleted, false);
  assert.deepEqual(await deleteOfferCv({ id: 3, offerId: 1 }), {});
  assert.equal(state.deleted, true);
});
