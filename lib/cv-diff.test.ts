import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";
import type { DiffRow } from "./cv-diff";

const { alignDiff, diffLines } = await import(pathToFileURL(resolve("lib", "cv-diff.ts")).href);

test("aligns replacements and leaves a blank cell for an unmatched addition", () => {
  const lines = diffLines(["start", "old", "end"], ["start", "new", "extra", "end"]);

  assert.deepEqual(lines, [
    [" ", "start"],
    ["+", "new"],
    ["+", "extra"],
    ["-", "old"],
    [" ", "end"],
  ]);
  assert.deepEqual(alignDiff(lines), [
    { left: [" ", "start"], right: [" ", "start"] },
    { left: ["-", "old"], right: ["+", "new"] },
    { left: undefined, right: ["+", "extra"] },
    { left: [" ", "end"], right: [" ", "end"] },
  ]);
});

test("preserves empty lines and aligns unmatched removals", () => {
  const lines = diffLines(["", "one", "two"], [""]);
  assert.deepEqual(alignDiff(lines), [
    { left: [" ", ""], right: [" ", ""] },
    { left: ["-", "one"], right: undefined },
    { left: ["-", "two"], right: undefined },
  ]);
});

test("keeps each version's original line order across multiple change blocks", () => {
  const before = ["same", "old", "middle", "remove", "end"];
  const after = ["same", "new", "middle", "insert", "end", "last"];
  const rows: DiffRow[] = alignDiff(diffLines(before, after));

  assert.deepEqual(
    rows.flatMap((row) => (row.left ? [row.left[1]] : [])),
    before,
  );
  assert.deepEqual(
    rows.flatMap((row) => (row.right ? [row.right[1]] : [])),
    after,
  );
});

test("handles empty inputs", () => {
  assert.deepEqual(alignDiff(diffLines([], [])), []);
  assert.deepEqual(alignDiff(diffLines([], ["added"])), [
    { left: undefined, right: ["+", "added"] },
  ]);
});
