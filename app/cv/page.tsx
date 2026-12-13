import Link from "next/link";
import { db } from "@/lib/db";
import { importMaster } from "./actions";
import { SubmitButton } from "../submit-button";
import { Icon, faArrowRight, faCircleCheck, faCircleExclamation, faUpload } from "../fa-icons";

export const dynamic = "force-dynamic";

export default async function CV({ searchParams }: { searchParams: Promise<{ erreur?: string }> }) {
  const [list, { erreur }] = await Promise.all([
    db.cVVersion.findMany({ orderBy: { createdAt: "desc" }, include: { offer: true } }),
    searchParams,
  ]);
  const master = list.find((v) => v.isMaster);

  return (
    <div className="space-y-7">
      <header>
        <p className="eyebrow mb-2">Votre profil professionnel</p>
        <h1>Mes CV</h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-500">
          Gérez votre CV maître et les versions adaptées à vos candidatures. Le CV maître est
          utilisé pour les analyses IA.
        </p>
      </header>

      {erreur && <p className="err">Choisissez un fichier .tex non vide de moins de 500 Ko.</p>}

      <section className="card flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-4">
          <span
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-lg ${master ? "bg-emerald-100 text-emerald-700" : "bg-amber-100 text-amber-700"}`}
          >
            <Icon icon={master ? faCircleCheck : faCircleExclamation} />
          </span>
          <div>
            <p className="text-sm font-semibold text-slate-900">
              {master ? "CV maître prêt" : "CV maître manquant"}
            </p>
            <p className="mt-1 text-sm leading-6 text-slate-500">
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
                    <h3 className="break-words font-semibold text-slate-900 group-hover:text-indigo-700">
                      {v.name}
                    </h3>
                    <p className="mt-1 text-xs text-slate-500">
                      Créé le {v.createdAt.toLocaleDateString("fr-FR")}
                    </p>
                  </div>
                  {v.isMaster && (
                    <span className="badge shrink-0 bg-emerald-100 text-emerald-950 ring-emerald-300">
                      CV maître
                    </span>
                  )}
                </div>
                <p className="mt-4 break-words text-sm text-slate-600">
                  {v.offer
                    ? `Version liée à ${v.offer.title} · ${v.offer.company}`
                    : "Version générale"}
                </p>
                <p className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700">
                  Ouvrir la version
                  <Icon icon={faArrowRight} />
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <h3 className="font-semibold text-slate-900">Aucune version de CV</h3>
            <p className="mt-2 text-sm text-slate-500">Importez votre CV maître pour commencer.</p>
          </div>
        )}
      </section>
    </div>
  );
}
