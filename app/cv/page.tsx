import Link from "next/link";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { importMaster } from "./actions";
import { SubmitButton } from "../submit-button";
import { Icon, faArrowRight, faCircleCheck, faCircleExclamation, faUpload } from "../fa-icons";

export const dynamic = "force-dynamic";

export default async function CV({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  logger.debug("Chargement de la liste des versions de CV.");
  const [list, { erreur }] = await Promise.all([
    db.orm.CVVersion.orderBy((version) => version.createdAt.desc())
      .include("offer")
      .all(),
    searchParams,
  ]).catch((error: unknown) => {
    logger.error(
      "Échec du chargement des versions de CV.",
      error instanceof Error ? error.name : "unknown",
    );
    throw error;
  });
  const master = list.find((v) => v.isMaster);

  return (
    <div className="space-y-7">
      <header>
        <p className="eyebrow mb-2">Votre profil professionnel</p>
        <h1>Mes CV</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 dark:text-slate-300">
          Gérez votre CV maître et les versions adaptées à vos candidatures. Le CV maître est
          utilisé pour les analyses IA.
        </p>
      </header>

      {erreur && <p className="err">Choisissez un fichier .tex non vide de moins de 500 Ko.</p>}

      <section className="card flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-lg ${master ? "bg-green-100 dark:bg-green-950 text-green-800 dark:text-green-200" : "bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-200"}`}
          >
            <Icon icon={master ? faCircleCheck : faCircleExclamation} />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-50">
              {master ? "CV maître prêt" : "CV maître manquant"}
            </p>
            <p className="mt-1 text-sm leading-6 text-slate-600 dark:text-slate-300">
              {master
                ? `Importé le ${master.createdAt.toLocaleDateString("fr-FR")}. Il est disponible pour vos analyses de candidatures.`
                : "Importez votre CV au format LaTeX (.tex) pour activer l’analyse de compatibilité des offres."}
            </p>
          </div>
        </div>
        {!master && (
          <form action={importMaster} className="flex w-full flex-col gap-3 sm:max-w-sm">
            <label className="field-label">
              Fichier LaTeX · 500 Ko maximum
              <input type="file" name="file" accept=".tex" required className="mt-2" />
            </label>
            <SubmitButton icon={faUpload} pendingText="Importation…">
              Importer mon CV maître
            </SubmitButton>
          </form>
        )}
      </section>

      <section className="space-y-4">
        <div className="flex items-end justify-between gap-3">
          <div>
            <h2 className="text-xl">Versions enregistrées</h2>
            <p className="section-description">
              {list.length} version{list.length > 1 ? "s" : ""} dans votre espace
            </p>
          </div>
        </div>

        {list.length ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {list.map((v) => (
              <Link key={v.id} href={`/cv/${v.id}`} className="card card-hover group">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="break-words font-semibold text-slate-900 dark:text-slate-50 group-hover:text-indigo-700 dark:group-hover:text-indigo-300">
                      {v.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      Créé le {v.createdAt.toLocaleDateString("fr-FR")}
                    </p>
                  </div>
                  {v.isMaster && (
                    <span className="badge shrink-0 bg-green-100 dark:bg-green-950 text-green-950 dark:text-green-100">
                      CV maître
                    </span>
                  )}
                </div>
                <p className="mt-4 break-words text-sm text-slate-600 dark:text-slate-300">
                  {v.offer
                    ? `Version liée à ${v.offer.title} · ${v.offer.company}`
                    : "Version générale"}
                </p>
                <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300">
                  Ouvrir la version
                  <Icon icon={faArrowRight} />
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-8 text-center">
            <h3 className="font-semibold text-slate-900 dark:text-slate-50">
              Aucune version de CV
            </h3>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Importez votre CV maître pour commencer.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
