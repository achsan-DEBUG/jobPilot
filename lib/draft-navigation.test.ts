import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const { handleDraftNavigation } = await import(
  pathToFileURL(resolve("lib", "draft-navigation.ts")).href
);

test("confirming Back steps past the duplicate guard history entry", () => {
  const calls: string[] = [];
  handleDraftNavigation(
    () => true,
    () => calls.push("back"),
    () => calls.push("restore-guard"),
  );
  assert.deepEqual(calls, ["back"]);
});

test("canceling Back restores the guard without navigating", () => {
  const calls: string[] = [];
  handleDraftNavigation(
    () => false,
    () => calls.push("back"),
    () => calls.push("restore-guard"),
  );
  assert.deepEqual(calls, ["restore-guard"]);
});
