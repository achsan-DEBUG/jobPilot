import "server-only";
import { randomUUID } from "node:crypto";
import { or } from "@prisma/orm-sqlite/orm-client";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { compilePdf, getRenderer, type Renderer } from "@/lib/cv-render-process";
import { renderKey, sourceHash } from "@/lib/cv-render-key";
import {
  canTransition,
  CvRenderError,
  RENDER_TIMEOUT_SECONDS,
  validateSource,
  type RenderStatus,
} from "@/lib/cv-render-model";

const metadata = [
  "key",
  "state",
  "generatedAt",
  "error",
  "owner",
  "launcherPid",
  "deadline",
] as const;
/** Render-key locks keep same-process SQLite claims from colliding. */
const requestLocks = new Map<string, Promise<void>>();

/** Runs a render claim after earlier claims for the same key finish. */
async function withRequestLock<T>(key: string, action: () => Promise<T>): Promise<T> {
  const previous = requestLocks.get(key) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  requestLocks.set(key, current);
  await previous;
  try {
    return await action();
  } finally {
    release();
    if (requestLocks.get(key) === current) requestLocks.delete(key);
  }
}

function isRunning(pid: number): boolean {
  logger.trace("Vérification de l’existence du processus de rendu.");
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ESRCH") return false;
    throw error;
  }
}

async function recover(key: string) {
  logger.trace("Récupération de l’état d’un rendu PDF.");
  const record = await db.orm.CVRender.where({ key })
    .select(...metadata)
    .firstOrThrow();
  if (
    (record.state === "pending" || record.state === "rendering") &&
    record.deadline &&
    record.deadline.getTime() < Date.now() &&
    (record.launcherPid === null || !isRunning(record.launcherPid))
  ) {
    await db.orm.CVRender.where({
      key,
      state: record.state,
      deadline: record.deadline,
      launcherPid: record.launcherPid,
    }).updateAndCount({
      state: "failed",
      error: new CvRenderError("interrupted").message,
      owner: null,
    });
  }
}

export async function cvPdfStatus(id: number): Promise<RenderStatus | null> {
  logger.debug("Lecture de l’état du PDF du CV.");
  const cv = await db.orm.CVVersion.where({ id }).select("content").first();
  if (!cv) return null;
  const previous = await db.orm.CVRender.where({ state: "ready" })
    .where((render) =>
      or(render.sourceHash.eq(sourceHash(cv.content)), render.versionLinks.some({ B: id })),
    )
    .select(...metadata)
    .orderBy((render) => render.generatedAt.desc())
    .first();
  let renderer: Renderer;
  try {
    renderer = await getRenderer();
  } catch (error) {
    if (!(error instanceof CvRenderError)) throw error;
    logger.warn("Moteur de rendu PDF indisponible pour la lecture de l’état.");
    return {
      state: "unavailable",
      generatedAt: previous?.generatedAt?.toISOString() ?? null,
      hasPdf: Boolean(previous),
      error: error.message,
    };
  }
  const key = renderKey(cv.content, renderer.fingerprint);
  const record = await db.orm.CVRender.where({ key })
    .select(...metadata)
    .first();
  if (!record)
    return {
      state: previous ? "stale" : "missing",
      generatedAt: previous?.generatedAt?.toISOString() ?? null,
      hasPdf: Boolean(previous),
      error: null,
    };
  await recover(key);
  const current = await db.orm.CVRender.where({ key })
    .select(...metadata)
    .firstOrThrow();
  if (
    current.state !== "pending" &&
    current.state !== "rendering" &&
    current.state !== "ready" &&
    current.state !== "failed"
  ) {
    throw new Error("Invalid persisted CV rendering state.");
  }
  return {
    state: current.state === "pending" && !current.owner ? "failed" : current.state,
    generatedAt:
      (current.state === "ready" ? current.generatedAt : previous?.generatedAt)?.toISOString() ??
      null,
    hasPdf: current.state === "ready" || Boolean(previous),
    error:
      current.state === "pending" && !current.owner
        ? new CvRenderError("interrupted").message
        : current.error,
  };
}

export async function requestCvPdf(id: number): Promise<{
  run: (() => Promise<void>) | null;
} | null> {
  logger.debug("Demande de génération du PDF du CV.");
  const cv = await db.orm.CVVersion.where({ id }).select("content").first();
  if (!cv) return null;
  validateSource(cv.content);
  const renderer = await getRenderer();
  const key = renderKey(cv.content, renderer.fingerprint);
  const owner = randomUUID();
  const claim = await withRequestLock(key, async () => {
    await db.orm.CVRender.upsert({
      create: {
        key,
        sourceHash: sourceHash(cv.content),
        fingerprint: renderer.fingerprint,
      },
      update: {},
    });
    await db.orm.CVRenderToCVVersion.upsert({
      create: { A: key, B: id },
      update: {},
      conflictOn: ["A", "B"],
    });
    await recover(key);
    if (!canTransition("failed", "pending")) throw new Error("Invalid retry transition.");
    await db.orm.CVRender.where({ key, state: "failed" }).updateAndCount({
      state: "pending",
      error: null,
      owner: null,
      launcherPid: null,
      deadline: null,
    });
    return db.orm.CVRender.where({ key, state: "pending", owner: null }).updateAndCount({
      owner,
      deadline: new Date(Date.now() + (RENDER_TIMEOUT_SECONDS + 60) * 1000),
    });
  });
  if (!claim) {
    logger.trace("Un autre processus possède déjà la demande de rendu PDF.");
    return { run: null };
  }
  logger.trace("Demande de rendu PDF réservée.");
  return { run: () => renderClaim(key, owner, cv.content, renderer) };
}

async function renderClaim(key: string, owner: string, source: string, renderer: Renderer) {
  logger.trace("Exécution de la tâche de rendu PDF réservée.");
  if (!canTransition("pending", "rendering")) throw new Error("Invalid compilation transition.");
  const started = await db.orm.CVRender.where({ key, owner, state: "pending" }).updateAndCount({
    state: "rendering",
  });
  if (!started) return;
  try {
    const pdf = await compilePdf(source, renderer, {
      onLaunch: async (launcherPid) => {
        logger.info("Démarrage du lanceur du bac à sable LaTeX.");
        const result = await db.orm.CVRender.where({
          key,
          owner,
          state: "rendering",
        }).updateAndCount({
          launcherPid,
        });
        if (!result) throw new CvRenderError("interrupted");
      },
    });
    if (!canTransition("rendering", "ready")) throw new Error("Invalid completion transition.");
    await db.orm.CVRender.where({ key, owner, state: "rendering" }).updateAndCount({
      state: "ready",
      pdf: new Uint8Array(pdf),
      byteCount: pdf.byteLength,
      generatedAt: new Date(),
      owner: null,
      launcherPid: null,
      deadline: null,
      error: null,
    });
    logger.debug("Génération PDF du CV terminée.");
  } catch (error) {
    logger.error(
      "Échec de la génération PDF du CV.",
      error instanceof CvRenderError ? error.category : "unexpected",
    );
    if (!canTransition("rendering", "failed"))
      throw new Error("Invalid failure transition.", { cause: error });
    await db.orm.CVRender.where({ key, owner, state: "rendering" }).updateAndCount({
      state: "failed",
      error:
        error instanceof CvRenderError
          ? error.message
          : "La génération PDF a échoué. Vérifiez le moteur du serveur.",
      owner: null,
    });
  }
}

export async function savedCvPdf(id: number) {
  logger.debug("Lecture du PDF enregistré du CV.");
  const cv = await db.orm.CVVersion.where({ id }).select("content").first();
  if (!cv) return null;
  try {
    const renderer = await getRenderer();
    const matching = await db.orm.CVRender.where({
      key: renderKey(cv.content, renderer.fingerprint),
      state: "ready",
    })
      .select("pdf", "generatedAt")
      .first();
    if (matching?.pdf) return matching;
  } catch (error) {
    if (!(error instanceof CvRenderError)) throw error;
    logger.warn("Moteur de rendu PDF indisponible ; recherche d’un PDF enregistré antérieur.");
  }
  return db.orm.CVRender.where({ state: "ready" })
    .where((render) =>
      or(render.sourceHash.eq(sourceHash(cv.content)), render.versionLinks.some({ B: id })),
    )
    .select("pdf", "generatedAt")
    .orderBy((render) => render.generatedAt.desc())
    .first();
}

export async function pruneCvPdfs() {
  logger.debug("Nettoyage des PDF de CV orphelins.");
  const cvs = await db.orm.CVVersion.select("content").all();
  const hashes = [...new Set(cvs.map((cv) => sourceHash(cv.content)))];
  await db.orm.CVRender.where((render) => render.versionLinks.none({}))
    .where((render) => render.sourceHash.notIn(hashes))
    .where((render) => render.state.in(["ready", "failed", "pending"]))
    .where({ owner: null })
    .deleteAndCount();
  logger.trace("Nettoyage des PDF de CV orphelins terminé.");
}
