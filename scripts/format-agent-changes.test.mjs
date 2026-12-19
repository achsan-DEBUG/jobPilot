import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./format-agent-changes.mjs", import.meta.url));

function repository(t) {
  const dir = mkdtempSync(join(tmpdir(), "jobpilot-agent-format-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  execFileSync("git", ["init", "-q", dir]);
  execFileSync("git", ["-C", dir, "config", "core.autocrlf", "false"]);
  writeFileSync(join(dir, ".prettierrc.json"), '{"semi": true}\n');
  writeFileSync(join(dir, ".prettierignore"), "ignored.js\n");
  writeFileSync(join(dir, ".gitignore"), "git-ignored.js\n");
  return dir;
}

function git(dir, ...args) {
  return execFileSync("git", ["-C", dir, ...args], { encoding: "utf8" });
}

function runHook(dir, event = {}) {
  return spawnSync(process.execPath, [script], {
    cwd: dir,
    input: JSON.stringify(event),
    encoding: "utf8",
  });
}

test("formats changed and untracked files without modifying the index or clean files", (t) => {
  const dir = repository(t);
  writeFileSync(join(dir, "clean.js"), "const clean=1\n");
  git(dir, "add", "clean.js");
  git(
    dir,
    "-c",
    "user.name=Test",
    "-c",
    "user.email=test@example.invalid",
    "-c",
    "commit.gpgsign=false",
    "commit",
    "-qm",
    "test",
  );
  writeFileSync(join(dir, "partially staged.js"), "const staged=1\n");
  git(dir, "add", "partially staged.js");
  writeFileSync(join(dir, "partially staged.js"), "const working=2\n");
  writeFileSync(join(dir, "untracked.js"), "const untracked=3\n");
  writeFileSync(join(dir, "ignored.js"), "const ignored=4\n");
  writeFileSync(join(dir, "git-ignored.js"), "const ignored=5\n");

  const result = runHook(dir);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {});
  assert.equal(readFileSync(join(dir, "partially staged.js"), "utf8"), "const working = 2;\n");
  assert.equal(git(dir, "show", ":partially staged.js"), "const staged=1\n");
  assert.equal(readFileSync(join(dir, "untracked.js"), "utf8"), "const untracked = 3;\n");
  assert.equal(readFileSync(join(dir, "clean.js"), "utf8"), "const clean=1\n");
  assert.equal(readFileSync(join(dir, "ignored.js"), "utf8"), "const ignored=4\n");
  assert.equal(readFileSync(join(dir, "git-ignored.js"), "utf8"), "const ignored=5\n");
});

test("formats renamed files and skips deleted files", (t) => {
  const dir = repository(t);
  writeFileSync(join(dir, "old.js"), "const renamed=1\n");
  writeFileSync(join(dir, "deleted.js"), "const deleted=1\n");
  git(dir, "add", "old.js", "deleted.js");
  git(
    dir,
    "-c",
    "user.name=Test",
    "-c",
    "user.email=test@example.invalid",
    "-c",
    "commit.gpgsign=false",
    "commit",
    "-qm",
    "test",
  );
  git(dir, "mv", "old.js", "new file.js");
  git(dir, "rm", "-q", "deleted.js");

  const result = runHook(dir);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {});
  assert.equal(readFileSync(join(dir, "new file.js"), "utf8"), "const renamed = 1;\n");
  assert.equal(git(dir, "show", ":new file.js"), "const renamed=1\n");
});

test("requests another agent turn when formatting fails, without a repeated block", (t) => {
  const dir = repository(t);
  writeFileSync(join(dir, "invalid.js"), "const =\n");

  const first = runHook(dir, { stop_hook_active: false });
  assert.equal(first.status, 0, first.stderr);
  assert.equal(JSON.parse(first.stdout).decision, "block");
  assert.match(first.stderr, /invalid\.js/);

  const retry = runHook(dir, { stop_hook_active: true });
  assert.equal(retry.status, 0, retry.stderr);
  assert.deepEqual(JSON.parse(retry.stdout), {});
  assert.match(retry.stderr, /invalid\.js/);
});
