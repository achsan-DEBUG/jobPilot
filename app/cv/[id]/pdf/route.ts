import { after } from "next/server";
import { z } from "zod";
import { cvPdfStatus, requestCvPdf, savedCvPdf } from "@/lib/cv-render";
import { CvRenderError } from "@/lib/cv-render-model";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const maxDuration = 150;
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
interface Context {
  params: Promise<{ id: string }>;
}

async function cvId(context: Context) {
  logger.trace("Validation de l’identifiant de CV pour la route PDF.");
  return z.coerce
    .number()
    .int()
    .positive()
    .safeParse((await context.params).id);
}

export async function GET(request: Request, context: Context) {
  logger.debug("Lecture du PDF ou de son état.");
  const id = await cvId(context);
  if (!id.success)
    return Response.json({ error: "Identifiant de CV invalide." }, { status: 400, headers });
  try {
    if (new URL(request.url).searchParams.has("status")) {
      const status = await cvPdfStatus(id.data);
      return status
        ? Response.json(status, { headers })
        : Response.json({ error: "CV introuvable." }, { status: 404, headers });
    }
    const artifact = await savedCvPdf(id.data);
    if (!artifact?.pdf)
      return Response.json(
        { error: "PDF introuvable. Générez-le depuis la page du CV." },
        { status: 404, headers },
      );
    const disposition = new URL(request.url).searchParams.has("download") ? "attachment" : "inline";
    return new Response(new Uint8Array(artifact.pdf), {
      headers: {
        ...headers,
        "Content-Type": "application/pdf",
        "Content-Length": String(artifact.pdf.byteLength),
        "Content-Disposition": `${disposition}; filename="cv-${id.data}.pdf"`,
      },
    });
  } catch (error) {
    logger.error(
      "Impossible de lire le PDF du CV.",
      error instanceof Error ? error.name : "unknown",
    );
    return Response.json({ error: "Lecture du PDF impossible." }, { status: 500, headers });
  }
}

export async function POST(request: Request, context: Context) {
  logger.debug("Demande API de génération PDF du CV.");
  const origin = request.headers.get("origin");
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    new URL(request.url).host;
  if (origin !== null && (!URL.canParse(origin) || new URL(origin).host !== host)) {
    logger.warn("Génération PDF refusée : origine non autorisée.");
    return Response.json({ error: "Origine non autorisée." }, { status: 403, headers });
  }
  const id = await cvId(context);
  if (!id.success)
    return Response.json({ error: "Identifiant de CV invalide." }, { status: 400, headers });
  try {
    const result = await requestCvPdf(id.data);
    if (!result) {
      logger.warn("Génération PDF refusée : CV introuvable.");
      return Response.json({ error: "CV introuvable." }, { status: 404, headers });
    }
    if (result.run) after(result.run);
    return Response.json({ accepted: true }, { status: 202, headers });
  } catch (error) {
    logger.error(
      "Impossible de démarrer la génération PDF.",
      error instanceof CvRenderError
        ? error.category
        : error instanceof Error
          ? error.name
          : "unknown",
    );
    return Response.json(
      {
        error:
          error instanceof CvRenderError
            ? error.message
            : "Impossible de démarrer la génération PDF.",
      },
      {
        status: error instanceof CvRenderError && error.category === "invalid" ? 422 : 503,
        headers,
      },
    );
  }
}
