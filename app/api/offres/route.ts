import { z } from "zod";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
const s = z
  .string()
  .trim()
  .default("")
  .transform((v) => v.slice(0, 30000));
const Body = z.object({
  title: s.pipe(z.string().min(1)),
  company: s.pipe(z.string().min(1)),
  location: s,
  contract: s,
  remote: s,
  salary: s,
  description: s,
  url: z.url().refine((url) => url.startsWith("http")),
});
export async function POST(req: Request) {
  logger.debug("Réception d’une offre depuis l’extension navigateur.");
  const token = process.env.JOBPILOT_TOKEN;
  if (!token || req.headers.get("x-jobpilot-token") !== token) {
    logger.warn("Enregistrement d’offre API refusé : jeton absent ou invalide.");
    return Response.json({ error: "Jeton JobPilot absent ou incorrect." }, { status: 401 });
  }
  const p = Body.safeParse(await req.json().catch(() => null));
  if (!p.success) {
    logger.warn("Enregistrement d’offre API refusé : données invalides.");
    return Response.json({ error: "Intitulé, entreprise ou URL manquant." }, { status: 400 });
  }
  try {
    if (await db.orm.JobOffer.where({ url: p.data.url }).first()) {
      logger.warn("Enregistrement d’offre API refusé : offre déjà enregistrée.");
      return Response.json({ error: "Offre déjà enregistrée." }, { status: 409 });
    }
    const o = await db.transaction(async (tx) => {
      const offer = await tx.orm.JobOffer.create(p.data);
      await tx.orm.ApplicationHistory.create({ offerId: offer.id, status: "À analyser" });
      return offer;
    });
    logger.debug("Enregistrement d’offre API terminé.");
    return Response.json({ id: o.id }, { status: 201 });
  } catch (error) {
    logger.error(
      "Échec de l’enregistrement d’une offre reçue par API.",
      error instanceof Error ? error.name : "unknown",
    );
    throw error;
  }
}
