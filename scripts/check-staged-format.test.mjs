import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const script = fileURLToPath(new URL("./check-staged-format.mjs", import.meta.url));
const hook = fileURLToPath(new URL("../.githooks/pre-commit", import.meta.url));
const nodeModules = fileURLToPath(new URL("../node_modules", import.meta.url));

function repository(t) {
  const dir = mkdtempSync(join(tmpdir(), "jobpilot-format-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  execFileSync("git", ["init", "-q", dir]);
  execFileSync("git", ["-C", dir, "config", "core.autocrlf", "false"]);
  writeFileSync(join(dir, ".prettierrc.json"), '{"semi": true}\n');
  writeFileSync(join(dir, ".prettierignore"), "ignored.js\n");
  writeFileSync(join(dir, ".gitignore"), "git-ignored.js\n");
  return dir;
}

function stage(dir, ...files) {
  execFileSync("git", ["-C", dir, "add", "-f", "--", ...files]);
}

function check(dir) {
  return spawnSync(process.execPath, [script], { cwd: dir, encoding: "utf8" });
}

test("checks staged content without changing partially staged files", (t) => {
  const dir = repository(t);
  const file = join(dir, "partially staged.js");
  writeFileSync(file, "const value = 1;\n");
  stage(dir, "partially staged.js");
  writeFileSync(file, "const value=2\n");

  const result = check(dir);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(readFileSync(file, "utf8"), "const value=2\n");
  assert.equal(
    execFileSync("git", ["-C", dir, "show", ":partially staged.js"], { encoding: "utf8" }),
    "const value = 1;\n",
  );
});

test("rejects unformatted staged content even when the working file is formatted", (t) => {
  const dir = repository(t);
  const file = join(dir, "file with spaces.js");
  writeFileSync(file, "const value=1\n");
  stage(dir, "file with spaces.js");
  writeFileSync(file, "const value = 1;\n");

  const result = check(dir);
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /file with spaces\.js/);
  assert.equal(readFileSync(file, "utf8"), "const value = 1;\n");
  assert.equal(
    execFileSync("git", ["-C", dir, "show", ":file with spaces.js"], { encoding: "utf8" }),
    "const value=1\n",
  );
});

test("skips ignored and unsupported files and accepts an empty index", (t) => {
  const dir = repository(t);
  assert.equal(check(dir).status, 0);
  for (const name of ["ignored.js", "git-ignored.js", "unsupported.xyz"]) {
    writeFileSync(join(dir, name), "const value=1\n");
    stage(dir, name);
  }
  const result = check(dir);
  assert.equal(result.status, 0, result.stderr);
});

test("reports invalid source as a failure", (t) => {
  const dir = repository(t);
  writeFileSync(join(dir, "invalid.js"), "const =\n");
  stage(dir, "invalid.js");
  const result = check(dir);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /SyntaxError/);
});

test("Git runs the hook and blocks a commit until staged content is formatted", (t) => {
  const dir = repository(t);
  mkdirSync(join(dir, ".githooks"));
  mkdirSync(join(dir, "scripts"));
  copyFileSync(hook, join(dir, ".githooks", "pre-commit"));
  chmodSync(join(dir, ".githooks", "pre-commit"), 0o755);
  copyFileSync(script, join(dir, "scripts", "check-staged-format.mjs"));
  symlinkSync(
    nodeModules,
    join(dir, "node_modules"),
    process.platform === "win32" ? "junction" : "dir",
  );
  execFileSync("git", ["-C", dir, "config", "core.hooksPath", ".githooks"]);

  const commit = () =>
    spawnSync(
      "git",
      [
        "-C",
        dir,
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.invalid",
        "-c",
        "commit.gpgsign=false",
        "commit",
        "-m",
        "test",
      ],
      { encoding: "utf8" },
    );

  writeFileSync(join(dir, "file.js"), "const value=1\n");
  stage(dir, "file.js");
  const rejected = commit();
  assert.notEqual(rejected.status, 0);
  assert.match(rejected.stderr, /Formatting required/);

  writeFileSync(join(dir, "file.js"), "const value = 1;\n");
  stage(dir, "file.js");
  const accepted = commit();
  assert.equal(accepted.status, 0, accepted.stderr);
});
