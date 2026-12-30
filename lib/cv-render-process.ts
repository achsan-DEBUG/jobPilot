import { spawn } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import {
  lstat,
  mkdir,
  mkdtemp,
  readFile,
  readdir,
  realpath,
  rm,
  stat,
  writeFile,
} from "node:fs/promises";
import { dirname, isAbsolute, join, relative, resolve } from "node:path";
import { z } from "zod";
import {
  CvRenderError,
  RENDER_TIMEOUT_SECONDS,
  validatePdf,
  validateSource,
} from "./cv-render-model.ts";

const manifestSchema = z.object({
  version: z.literal(1),
  digest: z.string().regex(/^[a-f0-9]{64}$/),
});

export interface Renderer {
  root: string;
  fingerprint: string;
  tex: string;
}
let configuration: Promise<Renderer> | undefined;

export function runtimeRoot(): string {
  if (process.env.CV_RENDERER_ROOT && !isAbsolute(process.env.CV_RENDERER_ROOT)) {
    throw new CvRenderError("unavailable");
  }
  const root = resolve(
    /*turbopackIgnore: true*/ process.env.CV_RENDERER_ROOT ||
      join(/*turbopackIgnore: true*/ process.cwd(), "data", "cv-renderer", "runtime"),
  );
  const projectFromRoot = relative(root, process.cwd());
  if (
    !isAbsolute(root) ||
    root.includes('"') ||
    dirname(root) === root ||
    (!projectFromRoot.startsWith("..") && !isAbsolute(projectFromRoot))
  ) {
    throw new CvRenderError("unavailable");
  }
  return root;
}

export async function runtimeDigest(root: string): Promise<string> {
  const hash = createHash("sha256");
  const files: { relative: string; path: string }[] = [];
  async function visit(directory: string, prefix: string) {
    const entries = await readdir(directory, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name, "en"));
    for (const entry of entries) {
      if (!prefix && entry.name === "manifest.json") continue;
      const relative = join(prefix, entry.name);
      const path = join(directory, entry.name);
      if (entry.isSymbolicLink()) throw new CvRenderError("unavailable");
      if (entry.isDirectory()) await visit(path, relative);
      else if (entry.isFile()) {
        // MiKTeX diagnostics are not compilation inputs and must never enter the fingerprint.
        if (/\.(log|lock)$/i.test(entry.name)) continue;
        files.push({ relative, path });
      }
    }
  }
  await visit(root, "");
  for (let offset = 0; offset < files.length; offset += 32) {
    const batch = files.slice(offset, offset + 32);
    const digests = await Promise.all(
      batch.map(async (file) =>
        createHash("sha256")
          .update(await readFile(file.path))
          .digest(),
      ),
    );
    for (let index = 0; index < batch.length; index++) {
      hash.update(batch[index].relative).update("\0").update(digests[index]);
    }
  }
  return hash.digest("hex");
}

export async function rendererPaths(root: string) {
  const rootInfo = await lstat(root);
  if (rootInfo.isSymbolicLink() || !rootInfo.isDirectory()) throw new CvRenderError("unavailable");
  const entries = await readdir(root);
  if (entries.some((name) => !["miktex", "perl", "manifest.json"].includes(name))) {
    throw new CvRenderError("unavailable");
  }
  const tex = join(root, "miktex", "texmfs", "install", "miktex", "bin", "x64", "pdflatex.exe");
  if (!(await stat(/*turbopackIgnore: true*/ tex)).isFile()) throw new CvRenderError("unavailable");
  return { tex };
}

/** Identifies LaTeX's requests for another pass without exposing its log. */
export function needsPdfRerun(log: string): boolean {
  return /Rerun to get|Label\(s\) may have changed|(?:please )?rerun (?:pdf)?latex/i.test(log);
}

/** Fingerprints cross-reference files generated in the current workspace. */
async function referenceDigest(workspace: string): Promise<string> {
  const hash = createHash("sha256");
  const entries = (await readdir(workspace, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && /\.(aux|toc|out|lof|lot)$/i.test(entry.name))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
  for (const entry of entries) {
    hash
      .update(entry.name)
      .update("\0")
      .update(await readFile(join(workspace, entry.name)));
  }
  return hash.digest("hex");
}

async function validateInputs(workspace: string, root: string): Promise<void> {
  const allowed = await Promise.all([realpath(workspace), realpath(root)]);
  const recorder = await readFile(join(workspace, "main.fls"), "utf8");
  for (const line of recorder.split(/\r?\n/)) {
    if (!line.startsWith("INPUT ")) continue;
    const input = line.slice(6);
    if (!input || input.toLowerCase() === "nul") continue;
    const path = await realpath(resolve(workspace, input));
    const runtimeInput = relative(allowed[1], path);
    if (
      !runtimeInput.startsWith("..") &&
      !isAbsolute(runtimeInput) &&
      (/\.(log|lock)$/i.test(runtimeInput) || runtimeInput.toLowerCase() === "manifest.json")
    ) {
      throw new CvRenderError("invalid");
    }
    if (
      !allowed.some((directory) => {
        const remainder = relative(directory, path);
        return !remainder.startsWith("..") && !isAbsolute(remainder);
      })
    ) {
      throw new CvRenderError("invalid");
    }
  }
}

export function getRenderer(): Promise<Renderer> {
  // The provisioned runtime is immutable while the server runs; maintenance requires a restart.
  configuration ??= (async () => {
    if (process.platform !== "win32") throw new CvRenderError("unavailable");
    const root = runtimeRoot();
    try {
      const manifest = manifestSchema.parse(
        JSON.parse(await readFile(join(root, "manifest.json"), "utf8")),
      );
      const paths = await rendererPaths(root);
      const digest = await runtimeDigest(root);
      if (digest !== manifest.digest) throw new CvRenderError("unavailable");
      return { root, fingerprint: digest, ...paths };
    } catch (error) {
      if (error instanceof CvRenderError) throw error;
      if (
        error instanceof z.ZodError ||
        error instanceof SyntaxError ||
        (error instanceof Error && "code" in error && error.code === "ENOENT")
      ) {
        throw new CvRenderError("unavailable");
      }
      throw error;
    }
  })().catch((error: unknown) => {
    configuration = undefined;
    throw error;
  });
  return configuration;
}

export async function runProcess(
  executable: string,
  args: string[],
  options: {
    cwd?: string;
    env?: NodeJS.ProcessEnv;
    timeout: number;
    onSpawn?: (pid: number) => Promise<void>;
  },
): Promise<number> {
  return new Promise((resolveExit, reject) => {
    const child = spawn(executable, args, { ...options, windowsHide: true, stdio: "ignore" });
    let failure: unknown;
    let launch = Promise.resolve();
    const timer = setTimeout(() => {
      failure = new CvRenderError("timeout");
      child.kill();
    }, options.timeout);
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("spawn", () => {
      if (options.onSpawn && child.pid) {
        launch = options.onSpawn(child.pid).catch((error: unknown) => {
          failure = error;
          child.kill();
        });
      }
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      void launch.then(() => {
        if (failure) reject(failure);
        else resolveExit(code ?? 126);
      });
    });
  });
}

export async function compilePdf(
  source: string,
  renderer: Renderer,
  options: { provision?: boolean; onLaunch?: (pid: number) => Promise<void> } = {},
): Promise<Uint8Array> {
  validateSource(source);
  const jobs = resolve("data", "cv-renderer", "jobs");
  await mkdir(jobs, { recursive: true, mode: 0o700 });
  const workspace = await mkdtemp(join(jobs, "cv-"));
  try {
    await writeFile(join(workspace, "main.tex"), source, { mode: 0o600 });
    const arguments_ = [
      `--${options.provision ? "enable" : "disable"}-installer`,
      "--disable-write18",
      "--dont-parse-first-line",
      "--recorder",
      "--interaction=nonstopmode",
      "--halt-on-error",
      "--file-line-error",
      "main.tex",
    ];
    const env: NodeJS.ProcessEnv = {
      NODE_ENV: "production",
      SystemRoot: process.env.SystemRoot,
      WINDIR: process.env.SystemRoot,
      COMSPEC: join(process.env.SystemRoot || "C:\\Windows", "System32", "cmd.exe"),
      PATH: [dirname(renderer.tex), join(process.env.SystemRoot || "C:\\Windows", "System32")].join(
        ";",
      ),
      TEMP: workspace,
      TMP: workspace,
      USERPROFILE: workspace,
      APPDATA: workspace,
      LOCALAPPDATA: workspace,
      HOME: workspace,
    };
    const deadline = Date.now() + (options.provision ? 600_000 : RENDER_TIMEOUT_SECONDS * 1000);
    let previousReferences: string | undefined;
    let converged = false;
    for (let pass = 0; pass < 5; pass++) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new CvRenderError("timeout");
      let code: number;
      if (options.provision) {
        // Provisioning is an explicit operator-only CLI step, never reachable through HTTP.
        code = await runProcess(renderer.tex, arguments_, {
          cwd: workspace,
          env,
          timeout: remaining,
        });
      } else {
        const requestPath = join(jobs, `${randomUUID()}.json`);
        const seconds = Math.max(1, Math.ceil(remaining / 1000));
        const request = JSON.stringify({
          runtime: renderer.root,
          workspace,
          executable: renderer.tex,
          arguments: arguments_,
          environment: Object.entries(env)
            .filter((entry): entry is [string, string] => typeof entry[1] === "string")
            .map(([key, value]) => `${key}=${value}`)
            .sort(),
          timeout: seconds,
        });
        try {
          code = await runProcess(
            "pwsh.exe",
            [
              "-NoProfile",
              "-NonInteractive",
              "-File",
              resolve("scripts", "cv-sandbox.ps1"),
              "-RequestPath",
              requestPath,
            ],
            {
              timeout: remaining + 30_000,
              onSpawn: async (pid) => {
                await options.onLaunch?.(pid);
                await writeFile(requestPath, request, { mode: 0o600 });
              },
            },
          );
        } finally {
          await rm(requestPath, { force: true });
        }
      }
      if (code !== 0) {
        throw new CvRenderError(code === 124 ? "timeout" : code === 125 ? "limit" : "compile");
      }
      if (!options.provision) await validateInputs(workspace, renderer.root);
      const references = await referenceDigest(workspace);
      const log = await readFile(join(workspace, "main.log"), "utf8");
      if (references === previousReferences && !needsPdfRerun(log)) {
        converged = true;
        break;
      }
      previousReferences = references;
    }
    if (!converged) throw new CvRenderError("compile");
    const path = join(workspace, "main.pdf");
    if (!(await stat(path)).isFile()) throw new CvRenderError("compile");
    const bytes = await readFile(path);
    validatePdf(bytes);
    return bytes;
  } finally {
    await rm(workspace, { recursive: true, force: true });
  }
}
