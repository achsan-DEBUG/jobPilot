import "server-only";
import { randomUUID } from "node:crypto";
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

const metadata = {
  key: true,
  state: true,
  generatedAt: true,
  error: true,
  owner: true,
  launcherPid: true,
  deadline: true,
} as const;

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
  const record = await db.cVRender.findUniqueOrThrow({ where: { key }, select: metadata });
  if (
    (record.state === "pending" || record.state === "rendering") &&
    record.deadline &&
    record.deadline.getTime() < Date.now() &&
    (record.launcherPid === null || !isRunning(record.launcherPid))
  ) {
    await db.cVRender.updateMany({
      where: {
        key,
        state: record.state,
        deadline: record.deadline,
        launcherPid: record.launcherPid,
      },
      data: { state: "failed", error: new CvRenderError("interrupted").message, owner: null },
    });
  }
}

export async function cvPdfStatus(id: number): Promise<RenderStatus | null> {
  logger.debug("Lecture de l’état du PDF du CV.");
  const cv = await db.cVVersion.findUnique({
    where: { id },
    select: { content: true },
  });
  if (!cv) return null;
  const previous = await db.cVRender.findFirst({
    where: {
      state: "ready",
      OR: [{ sourceHash: sourceHash(cv.content) }, { cvs: { some: { id } } }],
    },
    select: metadata,
    orderBy: { generatedAt: "desc" },
  });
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
  const record = await db.cVRender.findUnique({ where: { key }, select: metadata });
  if (!record)
    return {
      state: previous ? "stale" : "missing",
      generatedAt: previous?.generatedAt?.toISOString() ?? null,
      hasPdf: Boolean(previous),
      error: null,
    };
  await recover(key);
  const current = await db.cVRender.findUniqueOrThrow({ where: { key }, select: metadata });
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
  const cv = await db.cVVersion.findUnique({ where: { id }, select: { content: true } });
  if (!cv) return null;
  validateSource(cv.content);
  const renderer = await getRenderer();
  const key = renderKey(cv.content, renderer.fingerprint);
  const owner = randomUUID();
  await db.cVRender.upsert({
    where: { key },
    create: {
      key,
      sourceHash: sourceHash(cv.content),
      fingerprint: renderer.fingerprint,
      cvs: { connect: { id } },
    },
    update: { cvs: { connect: { id } } },
  });
  await recover(key);
  if (!canTransition("failed", "pending")) throw new Error("Invalid retry transition.");
  await db.cVRender.updateMany({
    where: { key, state: "failed" },
    data: { state: "pending", error: null, owner: null, launcherPid: null, deadline: null },
  });
  const claim = await db.cVRender.updateMany({
    where: { key, state: "pending", owner: null },
    data: { owner, deadline: new Date(Date.now() + (RENDER_TIMEOUT_SECONDS + 60) * 1000) },
  });
  if (!claim.count) {
    logger.trace("Un autre processus possède déjà la demande de rendu PDF.");
    return { run: null };
  }
  logger.trace("Demande de rendu PDF réservée.");
  return { run: () => renderClaim(key, owner, cv.content, renderer) };
}

async function renderClaim(key: string, owner: string, source: string, renderer: Renderer) {
  logger.trace("Exécution de la tâche de rendu PDF réservée.");
  if (!canTransition("pending", "rendering")) throw new Error("Invalid compilation transition.");
  const started = await db.cVRender.updateMany({
    where: { key, owner, state: "pending" },
    data: { state: "rendering" },
  });
  if (!started.count) return;
  try {
    const pdf = await compilePdf(source, renderer, {
      onLaunch: async (launcherPid) => {
        logger.info("Démarrage du lanceur du bac à sable LaTeX.");
        const result = await db.cVRender.updateMany({
          where: { key, owner, state: "rendering" },
          data: { launcherPid },
        });
        if (!result.count) throw new CvRenderError("interrupted");
      },
    });
    if (!canTransition("rendering", "ready")) throw new Error("Invalid completion transition.");
    await db.cVRender.updateMany({
      where: { key, owner, state: "rendering" },
      data: {
        state: "ready",
        pdf: new Uint8Array(pdf),
        byteCount: pdf.byteLength,
        generatedAt: new Date(),
        owner: null,
        launcherPid: null,
        deadline: null,
        error: null,
      },
    });
    logger.debug("Génération PDF du CV terminée.");
  } catch (error) {
    logger.error(
      "Échec de la génération PDF du CV.",
      error instanceof CvRenderError ? error.category : "unexpected",
    );
    if (!canTransition("rendering", "failed"))
      throw new Error("Invalid failure transition.", { cause: error });
    await db.cVRender.updateMany({
      where: { key, owner, state: "rendering" },
      data: {
        state: "failed",
        error:
          error instanceof CvRenderError
            ? error.message
            : "La génération PDF a échoué. Vérifiez le moteur du serveur.",
        owner: null,
      },
    });
  }
}

export async function savedCvPdf(id: number) {
  logger.debug("Lecture du PDF enregistré du CV.");
  const cv = await db.cVVersion.findUnique({ where: { id }, select: { content: true } });
  if (!cv) return null;
  try {
    const renderer = await getRenderer();
    const matching = await db.cVRender.findUnique({
      where: { key: renderKey(cv.content, renderer.fingerprint), state: "ready" },
      select: { pdf: true, generatedAt: true },
    });
    if (matching?.pdf) return matching;
  } catch (error) {
    if (!(error instanceof CvRenderError)) throw error;
    logger.warn("Moteur de rendu PDF indisponible ; recherche d’un PDF enregistré antérieur.");
  }
  return db.cVRender.findFirst({
    where: {
      state: "ready",
      OR: [{ sourceHash: sourceHash(cv.content) }, { cvs: { some: { id } } }],
    },
    select: { pdf: true, generatedAt: true },
    orderBy: { generatedAt: "desc" },
  });
}

export async function pruneCvPdfs() {
  logger.debug("Nettoyage des PDF de CV orphelins.");
  const cvs = await db.cVVersion.findMany({ select: { content: true } });
  const hashes = [...new Set(cvs.map((cv) => sourceHash(cv.content)))];
  await db.cVRender.deleteMany({
    where: {
      cvs: { none: {} },
      sourceHash: { notIn: hashes },
      state: { in: ["ready", "failed", "pending"] },
      owner: null,
    },
  });
  logger.trace("Nettoyage des PDF de CV orphelins terminé.");
}
