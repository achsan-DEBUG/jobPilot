import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "pdfjs-dist/package.json") {
      return nextResolve("data:text/javascript,export const version = 'test-version'", context);
    }
    if (specifier === "@/lib/logger") {
      return nextResolve(
        "data:text/javascript,export const logger = { debug() {}, trace() {}, error() {} }",
        context,
      );
    }
    return nextResolve(specifier, context);
  },
});
const { GET } = await import(
  pathToFileURL(resolve("app", "api", "pdfjs", "[...asset]", "route.ts")).href
);
const request = new Request("http://localhost/api/pdfjs/test-version");

test("serves only versioned PDF.js resources with their correct media type", async () => {
  const response = await GET(request, {
    params: Promise.resolve({ asset: ["test-version", "images", "loading-icon.gif"] }),
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("content-type"), "image/gif");
  assert.ok((await response.arrayBuffer()).byteLength > 0);
});

test("rejects resource traversal and unsupported versions", async () => {
  for (const asset of [
    ["test-version", "images", ".."],
    ["test-version", "build", "pdf.mjs"],
    ["other-version", "build", "pdf.worker.mjs"],
    ["test-version", "images", "extra", "loading-icon.gif"],
  ]) {
    const response = await GET(request, { params: Promise.resolve({ asset }) });
    assert.equal(response.status, 404);
  }
});
