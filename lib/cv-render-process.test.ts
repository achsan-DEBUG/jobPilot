import assert from "node:assert/strict";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { createServer } from "node:net";
import { join, resolve } from "node:path";
import { test } from "node:test";
import { compilePdf, getRenderer, runtimeDigest, runProcess } from "./cv-render-process.ts";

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
        executable: renderer.perl,
        environment: [
          `SystemRoot=${process.env.SystemRoot}`,
          `TEMP=${directory}`,
          `TMP=${directory}`,
          `PERL5LIB=${join(renderer.root, "perl", "perl", "lib")}`,
          `PATH=${join(renderer.root, "perl", "perl", "bin")};${join(process.env.SystemRoot || "C:\\Windows", "System32")}`,
          `USERPROFILE=${directory}`,
          `APPDATA=${directory}`,
          `LOCALAPPDATA=${directory}`,
        ],
        timeout: 30,
      };
      const result = join(directory, "result.txt");
      const secret = join(secretDir, "secret.txt");
      await writeFile(secret, "synthetic-private-marker");
      await writeFile(
        request,
        JSON.stringify({
          ...base,
          arguments: [
            "-e",
            "my ($secret, $result) = @ARGV; open my $out, '>', $result or die; " +
              "if (open my $in, '<', $secret) { print $out 'accessible'; } else { print $out 'blocked'; }",
            secret,
            result,
          ],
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
        request,
        JSON.stringify({
          ...base,
          arguments: [
            "-MIO::Socket::INET",
            "-e",
            "my $s = IO::Socket::INET->new(PeerAddr => '127.0.0.1', PeerPort => $ARGV[1], Proto => 'tcp', Timeout => 2); " +
              "my $status = $s ? 'connected' : 'blocked'; open my $out, '>', $ARGV[0] or die; print $out $status;",
            result,
            String(address.port),
          ],
        }),
      );
      assert.equal(await runProcess("pwsh.exe", args, { timeout: 50_000 }), 0);
      assert.equal(await readFile(result, "utf8"), "blocked");
      await writeFile(
        request,
        JSON.stringify({
          ...base,
          executable: renderer.perl,
          arguments: ["-e", "while (1) {}"],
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
