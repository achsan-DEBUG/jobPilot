import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createServer } from "node:net";
import { dirname, join, resolve } from "node:path";
import { test } from "node:test";
import {
  compilePdf,
  getRenderer,
  needsPdfRerun,
  runtimeDigest,
  runProcess,
} from "./cv-render-process.ts";

test("recognizes LaTeX cross-reference rerun requests", () => {
  assert.equal(
    needsPdfRerun("LaTeX Warning: Label(s) may have changed. Rerun to get references right."),
    true,
  );
  assert.equal(needsPdfRerun("Package rerunfilecheck Warning: Rerun to get outlines right"), true);
  assert.equal(needsPdfRerun("Output written on main.pdf"), false);
});

test("runtime fingerprint changes with compiler inputs but ignores diagnostic logs", async () => {
  const directory = await mkdtemp(join(tmpdir(), "cv-digest-"));
  try {
    await writeFile(join(directory, "package.sty"), "original");
    const original = await runtimeDigest(directory);
    await writeFile(join(directory, "diagnostic.log"), "private diagnostics");
    assert.equal(await runtimeDigest(directory), original);
    await writeFile(join(directory, "package.sty"), "changed");
    assert.notEqual(await runtimeDigest(directory), original);
    await rm(join(directory, "package.sty"));
    assert.notEqual(await runtimeDigest(directory), original);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

const native = process.platform === "win32" && process.env.CV_NATIVE_TESTS === "1";

test(
  "native pdfLaTeX repeats for references and rejects nonconverging documents",
  { skip: !native },
  async () => {
    const renderer = await getRenderer();
    let passes = 0;
    const source = String.raw`\documentclass{article}
\begin{document}
See section \ref{target}.
\section{Target}\label{target}
\end{document}`;
    const pdf = await compilePdf(source, renderer, {
      onLaunch: async () => {
        passes++;
      },
    });
    assert.ok(pdf.byteLength > 100);
    assert.ok(passes >= 2 && passes <= 5);
    await assert.rejects(
      compilePdf(
        String.raw`\documentclass{article}
\begin{document}
\typeout{LaTeX Warning: Label(s) may have changed. Rerun to get cross-references right.}
Test
\end{document}`,
        renderer,
      ),
      { category: "compile" },
    );
  },
);

test(
  "native MiKTeX compiles offline, rejects external inputs, and disables shell escape",
  { skip: !native },
  async () => {
    const directory = await mkdtemp(join(tmpdir(), "cv-private-"));
    try {
      const secret = join(directory, "private.tex");
      await writeFile(secret, "synthetic-private-marker");
      const path = secret.replaceAll("\\", "/");
      const source = String.raw`\documentclass{article}
\begin{document}
\immediate\write18{cmd /c echo escaped > escaped.txt}
\IfFileExists{escaped.txt}{\errmessage{Shell escape enabled}}{Shell escape blocked}
\end{document}`;
      const renderer = await getRenderer();
      const before = await runtimeDigest(renderer.root);
      const bytes = await compilePdf(source, renderer);
      assert.ok(bytes.byteLength > 100);
      await assert.rejects(
        compilePdf(
          String.raw`\documentclass{article}
\begin{document}\input{${path}}\end{document}`,
          renderer,
        ),
      );
      assert.equal(await runtimeDigest(renderer.root), before);
    } finally {
      await rm(directory, { recursive: true, force: true });
    }
  },
);

test(
  "native AppContainer denies private files and loopback network, and terminates timed-out processes",
  { skip: !native },
  async () => {
    const renderer = await getRenderer();
    const jobs = resolve("data", "cv-renderer", "jobs");
    await mkdir(jobs, { recursive: true });
    const directory = await mkdtemp(join(jobs, "cv-network-"));
    const secretDir = await mkdtemp(join(tmpdir(), "cv-secret-"));
    const server = createServer();
    await new Promise<void>((resolveServer, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolveServer);
    });
    const request = join(directory, "request.json");
    try {
      const base = {
        runtime: renderer.root,
        workspace: directory,
        executable: join(dirname(renderer.tex), "texlua.exe"),
        environment: [
          `SystemRoot=${process.env.SystemRoot}`,
          `TEMP=${directory}`,
          `TMP=${directory}`,
          `PATH=${dirname(renderer.tex)};${join(process.env.SystemRoot || "C:\\Windows", "System32")}`,
          `USERPROFILE=${directory}`,
          `APPDATA=${directory}`,
          `LOCALAPPDATA=${directory}`,
        ],
        timeout: 30,
      };
      const result = join(directory, "result.txt");
      const secret = join(secretDir, "secret.txt");
      const script = join(directory, "probe.lua");
      await writeFile(secret, "synthetic-private-marker");
      await writeFile(
        script,
        `local f = io.open(arg[1], "r")
local out = assert(io.open(arg[2], "w"))
out:write(f and "accessible" or "blocked")
if f then f:close() end
out:close()`,
      );
      await writeFile(
        request,
        JSON.stringify({
          ...base,
          arguments: [script, secret, result],
        }),
      );
      const args = [
        "-NoProfile",
        "-NonInteractive",
        "-File",
        resolve("scripts", "cv-sandbox.ps1"),
        "-RequestPath",
        request,
      ];
      assert.equal(await runProcess("pwsh.exe", args, { timeout: 50_000 }), 0);
      assert.equal(await readFile(result, "utf8"), "blocked");
      const address = server.address();
      assert.ok(address && typeof address !== "string");
      await writeFile(
        script,
        `local socket = require("socket")
local s = assert(socket.tcp())
s:settimeout(2)
local connected = s:connect("127.0.0.1", tonumber(arg[2]))
local out = assert(io.open(arg[1], "w"))
out:write(connected and "connected" or "blocked")
out:close()
s:close()`,
      );
      await writeFile(
        request,
        JSON.stringify({
          ...base,
          arguments: [script, result, String(address.port)],
        }),
      );
      assert.equal(await runProcess("pwsh.exe", args, { timeout: 50_000 }), 0);
      assert.equal(await readFile(result, "utf8"), "blocked");
      await writeFile(script, "while true do end");
      await writeFile(
        request,
        JSON.stringify({
          ...base,
          arguments: [script],
          timeout: 1,
        }),
      );
      assert.equal(await runProcess("pwsh.exe", args, { timeout: 20_000 }), 124);
    } finally {
      await new Promise<void>((resolveServer, reject) =>
        server.close((error) => (error ? reject(error) : resolveServer())),
      );
      await rm(directory, { recursive: true, force: true });
      await rm(secretDir, { recursive: true, force: true });
    }
  },
);
