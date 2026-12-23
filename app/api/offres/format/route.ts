import { z } from "zod";
import { db } from "@/lib/db";
import { formatOffer } from "@/lib/format-offer-ollama";
import { DESCRIPTION_LIMIT } from "@/lib/offer-format";
import { logger } from "@/lib/logger";
import { OllamaError } from "@/lib/ollama-client";

export async function POST(request: Request) {
  logger.debug("Demande de mise en forme d’une description d’offre.");
  const origin = request.headers.get("origin");
  // Next.js can construct request.url with an internal hostname instead of the browser's host.
  const host =
    request.headers.get("x-forwarded-host") ??
    request.headers.get("host") ??
    new URL(request.url).host;
  if (origin !== null && (!URL.canParse(origin) || new URL(origin).host !== host)) {
    logger.warn("Requête de mise en forme refusée : origine non autorisée.");
    return Response.json({ error: "Origine non autorisée." }, { status: 403 });
  }
  const body = await request.json().catch(() => null);
  const parsed = z
    .object({
      id: z.number().int().positive(),
      description: z.string().min(1).max(DESCRIPTION_LIMIT),
    })
    .safeParse(body);
  if (!parsed.success) {
    logger.warn("Mise en forme d’offre refusée : données invalides.");
    return Response.json({ error: "Description invalide." }, { status: 400 });
  }
  if (
    !(await db.jobOffer
      .findUnique({ where: { id: parsed.data.id }, select: { id: true } })
      .catch((error: unknown) => {
        logger.error(
          "Échec de la vérification de l’offre pour la mise en forme.",
          error instanceof Error ? error.name : "unknown",
        );
        throw error;
      }))
  ) {
    logger.warn("Mise en forme d’offre refusée : offre introuvable.");
    return Response.json({ error: "Offre introuvable." }, { status: 404 });
  }
  try {
    const description = await formatOffer(parsed.data.description);
    return Response.json({ description });
  } catch (error) {
    logger.error(
      "Échec de la mise en forme de la description.",
      error instanceof OllamaError
        ? "OllamaError"
        : error instanceof Error
          ? error.name
          : "unknown",
    );
    return Response.json(
      {
        error:
          error instanceof OllamaError
            ? error.message
            : "Impossible de mettre en forme cette description sans risque, ou Ollama est indisponible. Réessayez ou modifiez-la manuellement.",
      },
      { status: 422 },
    );
  }
}
