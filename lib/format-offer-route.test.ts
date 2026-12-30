import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const offerQuery = {
  select() {
    return this;
  },
  first: async () => ({ id: 1 }),
};
const db = { orm: { JobOffer: { where: () => offerQuery } } };
Object.defineProperty(globalThis, "__formatOfferDb", { value: db });

const mocks: Record<string, string> = {
  "@/lib/db": "export const db = globalThis.__formatOfferDb;",
  "@/lib/format-offer": `import { LlmError } from "@/lib/llm-client";
    export async function formatOffer(source) {
      if (source === "timeout") throw new LlmError("Le délai de réponse de 9Router est dépassé.");
      if (source === "unexpected") throw new Error("synthetic-private-marker");
      return { description: \`# \${source}\`, model: "synthetic/format-model" };
    }`,
  "@/lib/logger": "export const logger = { debug() {}, trace() {}, warn() {}, error() {} };",
};

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (mocks[specifier]) {
      return nextResolve(`data:text/javascript,${encodeURIComponent(mocks[specifier])}`, context);
    }
    if (specifier.startsWith("@/")) {
      return nextResolve(pathToFileURL(resolve(`${specifier.slice(2)}.ts`)).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { POST } = await import(
  pathToFileURL(resolve("app", "api", "offres", "format", "route.ts")).href
);

test("formats same-host requests even when Next.js uses an internal request URL", async () => {
  const cases: Record<string, string>[] = [
    { origin: "http://127.0.0.1:3000", host: "127.0.0.1:3000" },
    { origin: "http://localhost:3000", host: "localhost:3000" },
    {
      "origin": "https://jobpilot.example",
      "host": "localhost:3000",
      "x-forwarded-host": "jobpilot.example",
    },
    { origin: "http://localhost:3000" },
    {},
  ];
  for (const headers of cases) {
    const response = await POST(
      new Request("http://localhost:3000/api/offres/format", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ id: 1, description: "Mission" }),
      }),
    );
    assert.equal(response.status, 200, JSON.stringify(headers));
    assert.deepEqual(await response.json(), {
      description: "# Mission",
      model: "synthetic/format-model",
    });
  }
});

test("rejects foreign, malformed, and wrong-port origins before accessing offers", async (t) => {
  t.mock.method(offerQuery, "first", async () => {
    throw new Error("Rejected requests must not access the database or 9Router.");
  });

  for (const origin of [
    "https://foreign.example",
    "http://127.0.0.1:3001",
    "null",
    "not a URL",
    "",
  ]) {
    const response = await POST(
      new Request("http://localhost:3000/api/offres/format", {
        method: "POST",
        headers: { origin, "host": "127.0.0.1:3000", "Content-Type": "application/json" },
        body: JSON.stringify({ id: 1, description: "Mission" }),
      }),
    );
    assert.equal(response.status, 403, origin);
    assert.deepEqual(await response.json(), { error: "Origine non autorisée." });
  }
});

test("returns safe 9Router errors and hides unexpected error details", async () => {
  for (const [description, expected] of [
    ["timeout", /délai de réponse/],
    ["unexpected", /Impossible de mettre en forme/],
  ] as const) {
    const response = await POST(
      new Request("http://localhost:3000/api/offres/format", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: 1, description }),
      }),
    );
    assert.equal(response.status, 422);
    const result = await response.json();
    assert.match(result.error, expected);
    assert.doesNotMatch(result.error, /synthetic-private-marker/);
  }
});
