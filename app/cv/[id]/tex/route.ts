import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  logger.debug("Téléchargement du CV au format LaTeX.");
  const v = await db.cVVersion
    .findUnique({ where: { id: Number((await params).id) || 0 } })
    .catch((error: unknown) => {
      logger.error(
        "Échec de la lecture du CV au format LaTeX.",
        error instanceof Error ? error.name : "unknown",
      );
      throw error;
    });
  if (!v) {
    logger.warn("Téléchargement LaTeX refusé : CV introuvable.");
    return new Response("Introuvable", { status: 404 });
  }
  return new Response(v.content, {
    headers: {
      "Content-Type": "application/x-tex; charset=utf-8",
      "Content-Disposition": `attachment; filename="cv-${v.id}.tex"`,
    },
  });
}
