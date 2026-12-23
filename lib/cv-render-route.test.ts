import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const state = { requests: 0, after: 0 };
Object.defineProperty(globalThis, "__pdfRoute", { value: state });
const mocks: Record<string, string> = {
  "next/server": "export function after() { globalThis.__pdfRoute.after++; }",
  "@/lib/logger": "export const logger = { debug() {}, trace() {}, warn() {}, error() {} };",
  "@/lib/cv-render": `export async function requestCvPdf(id) {
      globalThis.__pdfRoute.requests++; return id === 999 ? null : { run: async () => {} };
    }
    export async function cvPdfStatus(id) {
      return id === 999 ? null : { state: "ready", hasPdf: true, error: null, generatedAt: null };
    }
    export async function savedCvPdf(id) {
      return id === 999 ? null : { pdf: new TextEncoder().encode("%PDF-1.7\\n%%EOF"), generatedAt: new Date() };
    }`,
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
const { GET, POST } = await import(
  pathToFileURL(resolve("app", "cv", "[id]", "pdf", "route.ts")).href
);
const context = (id: string) => ({ params: Promise.resolve({ id }) });

test("preview and attachment return the same private PDF without triggering compilation", async () => {
  const inline = await GET(new Request("http://localhost:3000/cv/1/pdf"), context("1"));
  const download = await GET(new Request("http://localhost:3000/cv/1/pdf?download"), context("1"));
  assert.equal(inline.headers.get("content-type"), "application/pdf");
  assert.match(inline.headers.get("content-disposition") ?? "", /^inline/);
  assert.match(download.headers.get("content-disposition") ?? "", /^attachment/);
  assert.equal(download.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await inline.arrayBuffer(), await download.arrayBuffer());
  assert.equal(state.requests, 0);
});

test("rejects foreign origins and invalid IDs before scheduling work", async () => {
  const response = await POST(
    new Request("http://localhost:3000/cv/1/pdf", {
      method: "POST",
      headers: { origin: "https://foreign.example", host: "localhost:3000" },
    }),
    context("1"),
  );
  assert.equal(response.status, 403);
  assert.equal(
    (
      await POST(
        new Request("http://localhost:3000/cv/abc/pdf", { method: "POST" }),
        context("abc"),
      )
    ).status,
    400,
  );
  assert.equal(state.requests, 0);
  assert.equal(state.after, 0);
});

test("schedules valid same-origin generation and returns explicit missing-record errors", async () => {
  const response = await POST(
    new Request("http://internal/cv/1/pdf", {
      method: "POST",
      headers: { "origin": "https://jobpilot.example", "x-forwarded-host": "jobpilot.example" },
    }),
    context("1"),
  );
  assert.equal(response.status, 202);
  assert.equal(state.after, 1);
  assert.equal(
    (
      await POST(
        new Request("http://localhost:3000/cv/999/pdf", { method: "POST" }),
        context("999"),
      )
    ).status,
    404,
  );
  assert.equal(
    (await GET(new Request("http://localhost:3000/cv/999/pdf?status"), context("999"))).status,
    404,
  );
});
