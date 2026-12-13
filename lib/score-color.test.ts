import assert from "node:assert/strict";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

const { scoreColor } = await import(pathToFileURL(resolve("lib", "score-color.ts")).href);

test("maps valid scores to their positions on the color scale", () => {
  assert.deepEqual(scoreColor(0), { "--score-position": "0%" });
  assert.deepEqual(scoreColor(50), { "--score-position": "50%" });
  assert.deepEqual(scoreColor(100), { "--score-position": "100%" });
});

test("leaves invalid scores without a color position", () => {
  for (const score of [-1, 101, 2.5, NaN, Infinity]) {
    assert.equal(scoreColor(score), undefined);
  }
});
