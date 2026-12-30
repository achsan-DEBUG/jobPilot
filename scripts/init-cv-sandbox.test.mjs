import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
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
  const runtime = join(root, "private runtime");
  const tex = join(miktex, "texmfs", "install", "miktex", "bin", "x64", "pdflatex.exe");
  mkdirSync(join(tex, ".."), { recursive: true });
  writeFileSync(tex, "invalid executable fixture\n");
  writeFileSync(join(miktex, "outside-texmfs.txt"), "do not copy\n");
  return { root, miktex, runtime, tex };
}

function initialize({ miktex, runtime }, ...args) {
  const result = spawnSync(
    "pwsh.exe",
    ["-NoProfile", "-NonInteractive", "-File", script, miktex, runtime, ...args],
    { encoding: "utf8", timeout: 30_000 },
  );
  assert.ifError(result.error);
  return result;
}

test("rejects missing tools before creating the runtime", windows, (t) => {
  const data = fixture(t);
  rmSync(data.tex);
  const result = initialize(data);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Missing /);
  assert.match(result.stderr, /pdfLaTeX/);
  assert.equal(existsSync(data.runtime), false);
});

test("preserves a populated runtime and its manifest", windows, (t) => {
  const data = fixture(t);
  mkdirSync(data.runtime);
  const manifest = join(data.runtime, "manifest.json");
  writeFileSync(manifest, "existing manifest\n");
  const result = initialize(data);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /RuntimeDir already exists/);
  assert.equal(readFileSync(manifest, "utf8"), "existing manifest\n");
});

test("rejects a runtime overlapping a source", windows, (t) => {
  const data = fixture(t);
  data.runtime = join(data.miktex, "runtime");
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
  symlinkSync(linked, join(data.miktex, "texmfs", "install", "linked"), "junction");
  const result = initialize(data);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /Unexpected link or junction/);
  assert.equal(existsSync(data.runtime), false);
});

test("cleans a failed staged installation without creating the runtime", windows, (t) => {
  const data = fixture(t);
  data.miktex = join(data.miktex, "texmfs");
  const result = initialize(data);
  assert.notEqual(result.status, 0);
  assert.equal(existsSync(data.runtime), false);
  assert.equal(readFileSync(data.tex, "utf8"), "invalid executable fixture\n");
});

test("requires a CV for replacement and preserves the existing runtime", windows, (t) => {
  const data = fixture(t);
  mkdirSync(data.runtime);
  const manifest = join(data.runtime, "manifest.json");
  writeFileSync(manifest, "existing manifest\n");
  const result = initialize(data, "-Replace");
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /requires MasterTex/);
  assert.equal(readFileSync(manifest, "utf8"), "existing manifest\n");
});

test("preserves the existing runtime when staged initialization fails", windows, (t) => {
  const data = fixture(t);
  mkdirSync(data.runtime);
  const manifest = join(data.runtime, "manifest.json");
  const master = join(data.root, "master.tex");
  writeFileSync(manifest, "existing manifest\n");
  writeFileSync(master, "synthetic input\n");
  const result = initialize(data, "-MasterTex", master, "-Replace");
  assert.notEqual(result.status, 0);
  assert.equal(readFileSync(manifest, "utf8"), "existing manifest\n");
  assert.equal(
    readdirSync(data.root).some((name) => name.includes(".staging-")),
    false,
  );
});
