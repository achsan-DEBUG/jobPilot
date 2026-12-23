import assert from "node:assert/strict";
import { mkdtemp, readFile, readdir, rm } from "node:fs/promises";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { resolve, join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { test, after } from "node:test";
import { pathToFileURL } from "node:url";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";
import { CvRenderError } from "./cv-render-model.ts";
import { renderKey } from "./cv-render-key.ts";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      context.parentURL?.includes("/generated/prisma/") &&
      specifier.startsWith(".") &&
      !specifier.endsWith(".ts")
    ) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});
const { PrismaClient } = await import("../generated/prisma/client.ts");
const directory = await mkdtemp(join(tmpdir(), "cv-render-db-"));
const path = join(directory, "test.db");
const sqlite = new DatabaseSync(path);
const migrations = await readdir(resolve("prisma", "migrations"), { withFileTypes: true });
for (const migration of migrations
  .filter((item) => item.isDirectory())
  .sort((a, b) => a.name.localeCompare(b.name))) {
  sqlite.exec(
    await readFile(resolve("prisma", "migrations", migration.name, "migration.sql"), "utf8"),
  );
}
sqlite.close();
const database = new PrismaClient({ adapter: new PrismaBetterSqlite3({ url: `file:${path}` }) });
const runtime = {
  fingerprint: "environment-one",
  calls: 0,
  logs: [] as string[],
  render: async () => Buffer.from("%PDF-1.7\nsynthetic\n%%EOF"),
  get: async () => ({ fingerprint: runtime.fingerprint }),
};
Object.defineProperty(globalThis, "__cvPdfDatabase", { value: database });
Object.defineProperty(globalThis, "__cvPdfRuntime", { value: runtime });
const mocks: Record<string, string> = {
  "@/lib/db": "export const db = globalThis.__cvPdfDatabase;",
  "@/lib/logger": `export const logger = {
    debug() {}, trace() {}, error() {}, warn() {},
    info(message) { globalThis.__cvPdfRuntime.logs.push(message); }
  };`,
  "@/lib/cv-render-process": `export const getRenderer = () => globalThis.__cvPdfRuntime.get();
    export async function compilePdf(source, renderer, options) {
      globalThis.__cvPdfRuntime.calls++;
      await options.onLaunch(process.pid);
      return globalThis.__cvPdfRuntime.render();
    }`,
};
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (mocks[specifier])
      return nextResolve(`data:text/javascript,${encodeURIComponent(mocks[specifier])}`, context);
    if (specifier.startsWith("@/"))
      return nextResolve(pathToFileURL(resolve(`${specifier.slice(2)}.ts`)).href, context);
    return nextResolve(specifier, context);
  },
});
const { requestCvPdf, cvPdfStatus, savedCvPdf, pruneCvPdfs } = await import("./cv-render.ts");
after(async () => {
  await database.$disconnect();
  await rm(directory, { recursive: true, force: true });
});

test("concurrent requests claim once, share PDFs across versions, and reuse persisted bytes", async () => {
  const first = await database.cVVersion.create({ data: { name: "First", content: "identical" } });
  const second = await database.cVVersion.create({
    data: { name: "Second", content: "identical" },
  });
  const requests = await Promise.all([requestCvPdf(first.id), requestCvPdf(second.id)]);
  const jobs = requests.flatMap((request) => (request?.run ? [request.run] : []));
  assert.equal(jobs.length, 1);
  await jobs[0]();
  assert.equal(runtime.calls, 1);
  assert.deepEqual(runtime.logs, ["Démarrage du lanceur du bac à sable LaTeX."]);
  assert.equal((await cvPdfStatus(first.id))?.state, "ready");
  assert.deepEqual((await savedCvPdf(first.id))?.pdf, (await savedCvPdf(second.id))?.pdf);
  assert.equal((await requestCvPdf(first.id))?.run, null);
  await database.$disconnect();
  assert.equal((await requestCvPdf(first.id))?.run, null);
  assert.equal(runtime.calls, 1);
  assert.equal(runtime.logs.length, 1);
  await database.cVVersion.delete({ where: { id: first.id } });
  await pruneCvPdfs();
  assert.equal(await database.cVRender.count(), 1);
  await database.cVVersion.delete({ where: { id: second.id } });
  await pruneCvPdfs();
  assert.equal(await database.cVRender.count(), 0);
});

test("changed inputs become stale and failed regeneration preserves the previous download", async (t) => {
  const cv = await database.cVVersion.create({
    data: { name: "Changed environment", content: "source" },
  });

  await (await requestCvPdf(cv.id))?.run?.();
  const old = (await savedCvPdf(cv.id))?.pdf;
  runtime.fingerprint = "environment-two";
  assert.equal((await cvPdfStatus(cv.id))?.state, "stale");
  t.mock.method(runtime, "render", async () => {
    throw new CvRenderError("compile");
  });
  await (await requestCvPdf(cv.id))?.run?.();
  const status = await cvPdfStatus(cv.id);
  assert.equal(status?.state, "failed");
  assert.match(status?.error ?? "", /compilation/);
  assert.deepEqual((await savedCvPdf(cv.id))?.pdf, old);
  assert.ok((await requestCvPdf(cv.id))?.run);
  runtime.fingerprint = "environment-one";
});

test("downloads the matching current artifact even when a newer artifact uses another environment", async () => {
  const cv = await database.cVVersion.create({
    data: { name: "Environment change", content: "same source" },
  });
  runtime.fingerprint = "environment-one";
  await (await requestCvPdf(cv.id))?.run?.();
  const first = (await savedCvPdf(cv.id))?.pdf;
  runtime.fingerprint = "environment-two";
  const secondPdf = Buffer.from("%PDF-1.7\nsecond environment\n%%EOF");
  const original = runtime.render;
  runtime.render = async () => secondPdf;
  try {
    await (await requestCvPdf(cv.id))?.run?.();
    assert.deepEqual((await savedCvPdf(cv.id))?.pdf, new Uint8Array(secondPdf));
    runtime.fingerprint = "environment-one";
    assert.deepEqual((await savedCvPdf(cv.id))?.pdf, first);
  } finally {
    runtime.render = original;
    runtime.fingerprint = "environment-one";
  }
});

test("recovers abandoned jobs only after their recorded launcher is no longer running", async () => {
  const cv = await database.cVVersion.create({
    data: { name: "Interrupted", content: "interrupted" },
  });
  const request = await requestCvPdf(cv.id);
  assert.ok(request?.run);
  const key = renderKey(cv.content, runtime.fingerprint);
  await database.cVRender.update({
    where: { key },
    data: {
      state: "rendering",
      deadline: new Date(0),
      launcherPid: process.pid,
    },
  });
  assert.equal((await cvPdfStatus(cv.id))?.state, "rendering");
  await database.cVRender.update({ where: { key }, data: { launcherPid: null } });
  assert.equal((await cvPdfStatus(cv.id))?.state, "failed");
  const retry = await requestCvPdf(cv.id);
  await retry?.run?.();
  assert.equal((await cvPdfStatus(cv.id))?.state, "ready");
});

test("rejects missing and invalid saved sources and explicitly reports an unavailable renderer", async (t) => {
  assert.equal(await requestCvPdf(999_999), null);
  const cv = await database.cVVersion.create({ data: { name: "Empty", content: " " } });
  await assert.rejects(requestCvPdf(cv.id), CvRenderError);
  t.mock.method(runtime, "get", async () => {
    throw new CvRenderError("unavailable");
  });
  const status = await cvPdfStatus(cv.id);
  assert.equal(status?.state, "unavailable");
  assert.equal(status?.hasPdf, false);
});
