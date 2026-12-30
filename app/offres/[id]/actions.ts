"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { readStoredAnalysis, updateSuggestions } from "@/lib/cv-suggestions";
import { generateCv } from "@/lib/generate-cv";
import { LlmError } from "@/lib/llm-client";
import { logger } from "@/lib/logger";
import { pruneCvPdfs } from "@/lib/cv-render";

const idSchema = z.number().int().positive();
const analysisSchema = z.string().max(1000000);

export async function saveSuggestions(input: {
  id: number;
  expected: string;
  suggestions: string[];
}): Promise<{ error?: string; analysis?: string }> {
  logger.debug("Enregistrement des suggestions d’amélioration du CV.");
  const parsed = z
    .object({
      id: idSchema,
      expected: analysisSchema,
      suggestions: z.array(z.string().max(30000)).max(100),
    })
    .safeParse(input);
  if (!parsed.success) {
    logger.warn("Enregistrement des suggestions refusé : données invalides.");
    return {
      error:
        "Suggestions invalides : 100 suggestions et 30 000 caractères par suggestion au maximum.",
    };
  }
  const { id, expected, suggestions } = parsed.data;
  const analysis = updateSuggestions(expected, suggestions);
  if (!analysis) {
    logger.warn("Enregistrement des suggestions refusé : analyse enregistrée invalide.");
    return { error: "L’analyse est invalide. Copiez vos modifications avant de recharger." };
  }
  try {
    const result = await db.orm.JobOffer.where({ id, analysis: expected }).updateAndCount({
      analysis,
    });
    if (!result) {
      logger.warn("Enregistrement des suggestions refusé : offre ou analyse modifiée.");
      return {
        error: "L’offre ou son analyse a changé. Copiez vos modifications avant de recharger.",
      };
    }
    revalidatePath(`/offres/${id}`);
    return { analysis };
  } catch (error) {
    logger.error(
      "Échec de l’enregistrement des suggestions.",
      error instanceof Error ? error.name : "unknown",
    );
    return { error: "Enregistrement impossible. Réessayez sans fermer cette page." };
  }
}

export async function generateOfferCv(input: {
  id: number;
  expected: string;
}): Promise<{ error?: string; model?: string }> {
  logger.debug("Démarrage de la génération du CV associé à l’offre.");
  const parsed = z.object({ id: idSchema, expected: analysisSchema }).safeParse(input);
  if (!parsed.success) {
    logger.warn("Génération du CV refusée : données invalides.");
    return { error: "Demande de génération invalide." };
  }
  const { id, expected } = parsed.data;
  try {
    const [offer, master] = await Promise.all([
      db.orm.JobOffer.where({ id }).first(),
      db.orm.CVVersion.where({ isMaster: true }).first(),
    ]);
    if (!offer) {
      logger.warn("Génération du CV refusée : offre introuvable.");
      return { error: "Cette offre n’existe plus." };
    }
    if (offer.analysis !== expected) {
      logger.warn("Génération du CV refusée : analyse modifiée.");
      return { error: "L’analyse a changé. Rechargez la page." };
    }
    const analysis = readStoredAnalysis(expected);
    if (!analysis) {
      logger.warn("Génération du CV refusée : analyse enregistrée invalide.");
      return { error: "L’analyse enregistrée est invalide." };
    }
    if (!master?.content.trim()) {
      logger.warn("Génération du CV refusée : CV maître absent.");
      return { error: "Importez d’abord un CV maître." };
    }
    const suggestions = analysis.modificationsCV
      .filter((item) => item.apres.trim())
      .map(({ section, apres }) => ({ section, apres }));
    if (!suggestions.length) {
      logger.warn("Génération du CV refusée : aucune suggestion non vide.");
      return { error: "Enregistrez au moins une suggestion non vide." };
    }

    const generated = await generateCv(master.content, suggestions, offer.description);
    const created = await db.transaction(async (tx) => {
      const currentOffer = await tx.orm.JobOffer.where({ id }).first();
      const currentMaster = await tx.orm.CVVersion.where({ id: master.id }).first();
      if (
        !currentOffer ||
        currentOffer.analysis !== expected ||
        currentOffer.description !== offer.description ||
        !currentMaster?.isMaster ||
        currentMaster.content !== master.content
      )
        return false;
      await tx.orm.CVVersion.create({
        name: `CV – ${currentOffer.title} · ${currentOffer.company}`,
        content: generated.content,
        offerId: id,
      });
      return true;
    });
    if (!created) {
      logger.warn("Génération du CV interrompue : les données associées ont changé.");
      return { error: "L’offre, l’analyse ou le CV maître a changé. Rechargez puis réessayez." };
    }
    revalidatePath(`/offres/${id}`);
    revalidatePath("/cv");
    return { model: generated.model };
  } catch (error) {
    logger.error(
      "Échec de la génération du CV.",
      error instanceof LlmError ? "LlmError" : error instanceof Error ? error.name : "unknown",
    );
    if (error instanceof LlmError) return { error: error.message };
    return { error: "Génération impossible. Vérifiez 9Router et réessayez." };
  }
}

export async function deleteOfferCv(input: {
  id: number;
  offerId: number;
}): Promise<{ error?: string }> {
  logger.debug("Suppression d’un CV associé à l’offre.");
  const parsed = z.object({ id: idSchema, offerId: idSchema }).safeParse(input);
  if (!parsed.success) {
    logger.warn("Suppression du CV refusée : données invalides.");
    return { error: "CV invalide." };
  }
  try {
    const result = await db.orm.CVVersion.where({
      id: parsed.data.id,
      offerId: parsed.data.offerId,
      isMaster: false,
    }).deleteAndCount();
    if (!result) {
      logger.warn("Suppression du CV refusée : version absente ou non associée à cette offre.");
      return { error: "Ce CV n’existe plus ou n’est pas lié à cette offre." };
    }
    await pruneCvPdfs();
    revalidatePath(`/offres/${parsed.data.offerId}`);
    revalidatePath("/cv");
    return {};
  } catch (error) {
    logger.error(
      "Échec de la suppression du CV associé à l’offre.",
      error instanceof Error ? error.name : "unknown",
    );
    return { error: "Suppression impossible. Réessayez." };
  }
}
