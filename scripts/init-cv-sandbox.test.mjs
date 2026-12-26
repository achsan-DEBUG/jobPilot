import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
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

const script = fileURLToPath(new URL("./init-cv-sandbox.ps1", import.meta.url));
const windows = { skip: process.platform !== "win32" };

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "jobpilot-sandbox-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const miktex = join(root, "MiKTeX portable");
  const perl = join(root, "Strawberry Perl");
  const runtime = join(root, "private runtime");
  const files = [
    join(miktex, "texmfs", "install", "miktex", "bin", "x64", "pdflatex.exe"),
    join(miktex, "texmfs", "install", "scripts", "latexmk", "latexmk.pl"),
    join(perl, "perl", "bin", "perl.exe"),
  ];
  for (const file of files) {
    mkdirSync(join(file, ".."), { recursive: true });
    writeFileSync(file, "invalid executable fixture\n");
  }
  writeFileSync(join(miktex, "outside-texmfs.txt"), "do not copy\n");
  return { root, miktex, perl, runtime, files };
}

function initialize({ miktex, perl, runtime }) {
  const result = spawnSync(
    "pwsh.exe",
    ["-NoProfile", "-NonInteractive", "-File", script, miktex, perl, runtime],
    { encoding: "utf8", timeout: 30_000 },
  );
  assert.ifError(result.error);
  return result;
}

test("rejects missing tools before creating the runtime", windows, (t) => {
  const data = fixture(t);
  rmSync(data.files[1]);
  const result = initialize(data);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Missing /);
  assert.match(result.stderr, /latexmk\.pl/);
  assert.equal(existsSync(data.runtime), false);
});

test("preserves a populated runtime and its manifest", windows, (t) => {
  const data = fixture(t);
  mkdirSync(data.runtime);
  const manifest = join(data.runtime, "manifest.json");
  writeFileSync(manifest, "existing manifest\n");
  const result = initialize(data);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /RuntimeDir is not empty/);
  assert.equal(readFileSync(manifest, "utf8"), "existing manifest\n");
});

test("rejects a runtime overlapping a source", windows, (t) => {
  const data = fixture(t);
  data.runtime = join(data.perl, "runtime");
  const result = initialize(data);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /must not overlap/);
  assert.equal(existsSync(data.runtime), false);
});

test("rejects source junctions without following or copying them", windows, (t) => {
  const data = fixture(t);
  const linked = join(data.root, "linked contents");
  mkdirSync(linked);
  writeFileSync(join(linked, "private.txt"), "not a runtime input\n");
  symlinkSync(linked, join(data.perl, "linked"), "junction");
  const result = initialize(data);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Links and junctions are not supported/);
  assert.equal(existsSync(data.runtime), false);
});

test("copies only texmfs and Perl, and leaves no manifest when tool checks fail", windows, (t) => {
  const data = fixture(t);
  // Also accept the texmfs directory itself as the MiKTeX argument.
  data.miktex = join(data.miktex, "texmfs");
  const result = initialize(data);
  assert.notEqual(result.status, 0);
  assert.equal(
    readFileSync(join(data.runtime, "perl", "perl", "bin", "perl.exe"), "utf8"),
    "invalid executable fixture\n",
  );
  assert.equal(
    existsSync(
      join(data.runtime, "miktex", "texmfs", "install", "scripts", "latexmk", "latexmk.pl"),
    ),
    true,
  );
  assert.equal(existsSync(join(data.runtime, "miktex", "outside-texmfs.txt")), false);
  assert.equal(existsSync(join(data.runtime, "manifest.json")), false);
  assert.equal(readFileSync(data.files[2], "utf8"), "invalid executable fixture\n");
});
