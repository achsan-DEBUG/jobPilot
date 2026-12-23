"use server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { pruneCvPdfs } from "@/lib/cv-render";
import { logger } from "@/lib/logger";
export async function importMaster(f: FormData) {
  logger.debug("Importation du CV maître.");
  const file = f.get("file");
  if (
    await db.cVVersion.findFirst({ where: { isMaster: true } }).catch((error: unknown) => {
      logger.error(
        "Échec de la vérification du CV maître existant.",
        error instanceof Error ? error.name : "unknown",
      );
      throw error;
    })
  ) {
    logger.warn("Importation du CV maître ignorée : un CV maître existe déjà.");
    redirect("/cv");
  }
  if (!(file instanceof File) || !file.name.endsWith(".tex") || !file.size || file.size > 500000) {
    logger.warn("Importation du CV maître refusée : fichier invalide.");
    redirect("/cv?erreur=1");
  }
  await db.cVVersion
    .create({
      data: { name: "CV maître", content: await file.text(), isMaster: true },
    })
    .catch((error: unknown) => {
      logger.error(
        "Échec de l’importation du CV maître.",
        error instanceof Error ? error.name : "unknown",
      );
      throw error;
    });
  redirect("/cv");
}
export async function newVersion(f: FormData) {
  logger.debug("Création d’une nouvelle version de CV.");
  const name = String(f.get("name") || "").trim() || "Nouvelle version";
  const content = String(f.get("content") || "").replace(/\r\n/g, "\n");
  const v = await db.cVVersion
    .create({ data: { name, content, offerId: Number(f.get("offerId")) || null } })
    .catch((error: unknown) => {
      logger.error(
        "Échec de la création de la version de CV.",
        error instanceof Error ? error.name : "unknown",
      );
      throw error;
    });
  redirect(`/cv/${v.id}`);
}
export async function removeVersion(f: FormData) {
  logger.debug("Suppression d’une version de CV.");
  const result = await db.cVVersion
    .deleteMany({ where: { id: Number(f.get("id")), isMaster: false } })
    .catch((error: unknown) => {
      logger.error(
        "Échec de la suppression de la version de CV.",
        error instanceof Error ? error.name : "unknown",
      );
      throw error;
    });
  if (!result.count) logger.warn("Suppression ignorée : version de CV absente ou protégée.");
  await pruneCvPdfs();
  redirect("/cv");
}
