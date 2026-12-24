"use server";
import { analyseLocalAi } from "@/lib/analyze-offer-ollama";
import { db, STATUSES } from "@/lib/db";
import { logger } from "@/lib/logger";
import { DESCRIPTION_LIMIT } from "@/lib/offer-format";
import { OllamaError } from "@/lib/ollama-client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
const t = z.string().trim().max(30000).default("");
const Offer = z.object({
  title: t.pipe(z.string().min(1)),
  company: t.pipe(z.string().min(1)),
  location: t,
  contract: t,
  remote: t,
  salary: t,
  description: z.string().max(30000).default(""),
  notes: t,
  url: z.union([z.literal(""), z.url().refine((url) => url.startsWith("http"))]),
  status: z.string().refine((s) => STATUSES.includes(s)),
});
export async function save(_state: { error: string }, f: FormData) {
  logger.debug("Enregistrement d’une offre.");
  const id = Number(f.get("id")) || 0;
  const p = Offer.safeParse(Object.fromEntries(f));
  if (!p.success) {
    logger.warn("Enregistrement d’offre refusé : données invalides.");
    return { error: "Vérifiez les champs, notamment l’intitulé, l’entreprise et l’URL." };
  }
  const d = { ...p.data, url: p.data.url || null };
  if (
    d.url &&
    (await db.orm.JobOffer.where({ url: d.url })
      .where((offer) => offer.id.neq(id))
      .first()
      .catch((error: unknown) => {
        logger.error(
          "Échec de la vérification du doublon d’offre.",
          error instanceof Error ? error.name : "unknown",
        );
        throw error;
      }))
  ) {
    logger.warn("Enregistrement d’offre refusé : offre déjà enregistrée.");
    return { error: "Une offre avec cette URL existe déjà." };
  }
  const original = f.get("originalDescription");
  if (id && typeof original !== "string") {
    logger.warn("Enregistrement d’offre refusé : description initiale absente.");
    return { error: "Description initiale manquante." };
  }
  const originalDescription = typeof original === "string" ? original : "";
  const o = await db
    .transaction(async (tx) => {
      const old = id ? await tx.orm.JobOffer.where({ id }).first() : null;
      if (id && !old) return null;
      const changed = old?.status !== d.status;
      const { description, ...fields } = d;
      const descriptionChanged = !old || description !== originalDescription;
      const data = {
        ...fields,
        ...(descriptionChanged ? { description } : {}),
        appliedAt: old?.appliedAt ?? (d.status === "Candidature envoyée" ? new Date() : null),
      };
      if (!old) {
        const created = await tx.orm.JobOffer.create(data);
        await tx.orm.ApplicationHistory.create({ offerId: created.id, status: d.status });
        return created;
      }
      const updated = await tx.orm.JobOffer.where({ id })
        .with(
          (offer) =>
            descriptionChanged && offer.where((row) => row.description.eq(originalDescription)),
        )
        .updateAndCount(data);
      if (!updated) return null;
      if (changed) await tx.orm.ApplicationHistory.create({ offerId: id, status: d.status });
      return { id };
    })
    .catch((error: unknown) => {
      logger.error(
        "Échec de l’enregistrement de l’offre.",
        error instanceof Error ? error.name : "unknown",
      );
      throw error;
    });
  if (!o) {
    logger.warn("Enregistrement d’offre refusé : offre ou description modifiée.");
    return {
      error:
        "L’offre a été supprimée ou sa description a changé. Copiez vos modifications avant de recharger.",
    };
  }
  revalidatePath("/", "layout");
  redirect(`/offres/${o.id}?ok=1`);
}

export async function saveDescription(input: {
  id: number;
  description: string;
  expected: string;
}): Promise<{ error?: string }> {
  logger.debug("Enregistrement de la description d’une offre.");
  const parsed = z
    .object({
      id: z.number().int().positive(),
      description: z.string().max(DESCRIPTION_LIMIT),
      expected: z.string().max(DESCRIPTION_LIMIT),
    })
    .safeParse(input);
  if (!parsed.success) {
    logger.warn("Description d’offre refusée : données invalides.");
    return { error: "Description invalide ou supérieure à 30 000 caractères." };
  }
  try {
    const { id, description, expected } = parsed.data;
    const updated = await db.orm.JobOffer.where({ id })
      .where((offer) => offer.description.eq(expected))
      .updateAndCount({ description });
    if (!updated) {
      logger.warn("Enregistrement de description refusé : offre absente ou description modifiée.");
      return {
        error:
          "L’offre a été supprimée ou sa description a changé. Copiez votre texte avant de recharger.",
      };
    }
    revalidatePath("/", "layout");
    return {};
  } catch (error) {
    logger.error(
      "Échec de l’enregistrement de la description d’offre.",
      error instanceof Error ? error.name : "unknown",
    );
    return { error: "L’enregistrement a échoué. Réessayez sans fermer cette page." };
  }
}
export async function remove(f: FormData) {
  logger.debug("Suppression d’une offre.");
  await db.orm.JobOffer.where({ id: Number(f.get("id")) })
    .deleteFirst()
    .then((deleted) => {
      if (!deleted) throw new Error("Offer not found.");
    })
    .catch((error: unknown) => {
      logger.error(
        "Échec de la suppression de l’offre.",
        error instanceof Error ? error.name : "unknown",
      );
      throw error;
    });
  revalidatePath("/", "layout");
  redirect("/offres");
}
export async function runAnalysis(f: FormData) {
  logger.debug("Démarrage de l’analyse d’une candidature.");
  const id = Number(f.get("id"));
  let error = "";
  try {
    const o = await db.orm.JobOffer.where({ id }).firstOrThrow();
    const cv = await db.orm.CVVersion.where({ isMaster: true }).first();
    const profile = cv?.content
      .replace(/(^|[^\\])%.*$/gm, "$1")
      .replace(/^[\s\S]*?\\begin\{document\}/, "")
      .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[email]")
      .replace(/(\+33|0)[ .~]?[1-9]([ .~-]?\d{2}){4}/g, "[téléphone]");
    if (!o.description || !profile)
      throw new Error(
        "Renseignez d'abord la description de l'offre et importez votre CV maître dans « Mes CV ».",
      );
    const a = await analyseLocalAi(
      `Intitulé : ${o.title}\nEntreprise : ${o.company}\nLocalisation : ${o.location}\nContrat : ${o.contract}\n\nDescription :\n${o.description}`,
      profile,
    );
    const updated = await db.orm.JobOffer.where({ id })
      .where((offer) => offer.analysis.eq(o.analysis))
      .updateAndCount({ score: a.score, analysis: JSON.stringify(a) });
    if (!updated)
      throw new Error("L’analyse a changé pendant son actualisation. Rechargez puis réessayez.");
  } catch (e) {
    logger.error(
      "Échec de l’analyse de candidature.",
      e instanceof OllamaError ? "OllamaError" : e instanceof Error ? e.name : "unknown",
    );
    error =
      e instanceof OllamaError || (e instanceof Error && e.name === "Error")
        ? e.message
        : "L'analyse a échoué (réseau ou réponse invalide). Réessayez.";
  }
  revalidatePath("/", "layout");
  redirect(`/offres/${id}${error ? `?erreur=${encodeURIComponent(error)}` : "?analyse=1"}`);
}
