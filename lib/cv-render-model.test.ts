import assert from "node:assert/strict";
import { test } from "node:test";
import {
  canTransition,
  CvRenderError,
  PDF_LIMIT,
  validatePdf,
  validateSource,
} from "./cv-render-model.ts";
import { renderKey } from "./cv-render-key.ts";

test("render keys distinguish exact saved sources and renderer environments", () => {
  const key = renderKey("CV\n", "renderer-a");
  assert.equal(renderKey("CV\n", "renderer-a"), key);
  assert.notEqual(renderKey("CV\r\n", "renderer-a"), key);
  assert.notEqual(renderKey("Changed\n", "renderer-a"), key);
  assert.notEqual(renderKey("CV\n", "renderer-b"), key);
});

test("render state machine permits retries but never overwrites a completed artifact", () => {
  assert.equal(canTransition("pending", "rendering"), true);
  assert.equal(canTransition("rendering", "ready"), true);
  assert.equal(canTransition("rendering", "failed"), true);
  assert.equal(canTransition("failed", "pending"), true);
  assert.equal(canTransition("ready", "rendering"), false);
  assert.equal(canTransition("pending", "ready"), false);
});

test("source validation enforces the UTF-8 byte limit and rejects empty input", () => {
  validateSource("a".repeat(500_000));
  for (const input of [" ", "é".repeat(250_001)]) {
    assert.throws(() => validateSource(input), CvRenderError);
  }
});

test("PDF validation rejects truncated, non-PDF and oversized output", () => {
  validatePdf(Buffer.from("%PDF-1.7\ncontent\n%%EOF\n"));
  for (const bytes of [
    Buffer.from("not a PDF"),
    Buffer.from("%PDF-1.7\ntruncated"),
    Buffer.alloc(PDF_LIMIT + 1),
  ]) {
    assert.throws(() => validatePdf(bytes), CvRenderError);
  }
});
