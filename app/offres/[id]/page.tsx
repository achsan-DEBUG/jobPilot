import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Analysis } from "@/lib/analysis";
import { logger } from "@/lib/logger";
import { localAiModel } from "@/lib/ollama";
import { remove, runAnalysis } from "../../actions";
import { OfferForm } from "../form";
import { SubmitButton } from "../../submit-button";

const statusStyles: Record<string, string> = {
  "À analyser": "bg-amber-50 text-amber-800 ring-amber-200",
  "À postuler": "bg-sky-50 text-sky-800 ring-sky-200",
  "Candidature envoyée": "bg-indigo-50 text-indigo-800 ring-indigo-200",
  "Entretien": "bg-violet-50 text-violet-800 ring-violet-200",
  "Offre reçue": "bg-emerald-50 text-emerald-800 ring-emerald-200",
  "Refus": "bg-rose-50 text-rose-800 ring-rose-200",
  "Abandonnée": "bg-slate-100 text-slate-600 ring-slate-200",
  "Archivée": "bg-slate-100 text-slate-600 ring-slate-200",
};

export default async function Offre({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; analyse?: string; erreur?: string; modifier?: string }>;
}) {
  const id = Number((await params).id),
    { ok, analyse, erreur, modifier } = await searchParams;
  const [o, masterCv] = await Promise.all([
    Number.isInteger(id)
      ? db.jobOffer.findUnique({ where: { id }, include: { history: { orderBy: { at: "desc" } } } })
      : null,
    db.cVVersion.findFirst({ where: { isMaster: true }, select: { id: true } }),
  ]);

  if (!o) notFound();

  // Déterminer l'analyse actuelle depuis la base de données
  let a = null;
  try {
    const parsed = JSON.parse(o.analysis ?? "null");
    a = Analysis.safeParse(parsed).data;
  } catch (error) {
    logger.warn("Impossible de lire l'analyse enregistrée :", error);
  }

  if (modifier || (erreur && !o.description))
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        <Link href={`/offres/${id}`} className="text-sm text-indigo-700">
          ← Annuler
        </Link>
        {erreur && <p className="err">{erreur}</p>}
        <OfferForm o={o} />
        <form action={remove} className="flex items-center gap-3 text-sm">
          <input type="hidden" name="id" value={o.id} />
          <label>
            <input type="checkbox" required /> Confirmer la suppression
          </label>
          <button className="!bg-red-600">Supprimer</button>
        </form>
      </div>
    );

  const canAnalyse = Boolean(o.description.trim() && masterCv);
  const infos: [string, string | undefined][] = [
    ["Localisation", o.location],
    ["Contrat", o.contract],
    ["Télétravail", o.remote],
    ["Salaire", o.salary],
    ["Expérience", a?.experience],
    ["Séniorité", a?.seniorite],
  ];
  const points = (titre: string, l: string[]) =>
    !!l.length && (
      <div>
        <h3 className="mb-1 font-semibold">{titre}</h3>
        <ul className="list-disc space-y-1 pl-5">
          {l.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
      </div>
    );

  return (
    <div className="mx-auto max-w-5xl space-y-7 pb-16">
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/offres"
          className="text-sm font-medium text-slate-500 transition hover:text-indigo-700"
        >
          ← Toutes les offres
        </Link>
        <Link
          href={`/offres/${id}?modifier=1`}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-indigo-200 hover:text-indigo-700"
        >
          Modifier l’offre
        </Link>
      </div>

      {ok && <p className="ok">Offre enregistrée.</p>}
      {analyse && <p className="ok">Analyse enregistrée avec succès.</p>}
      {erreur && <p className="err">{erreur}</p>}

      <header className="rounded-2xl border border-slate-200 bg-gradient-to-br from-white to-indigo-50/60 p-5 shadow-sm sm:p-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <div
              className={`mb-3 inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${statusStyles[o.status] ?? statusStyles["Archivée"]}`}
            >
              {o.status}
            </div>
            <h1>{o.title}</h1>
            <p className="mt-2 text-lg font-medium text-slate-600">{o.company}</p>
            <p className="mt-3 text-sm text-slate-500">
              Ajoutée le {o.createdAt.toLocaleDateString("fr-FR")}
            </p>
          </div>
          {o.url && (
            <a
              href={o.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-indigo-200 bg-white px-4 py-2.5 text-sm font-semibold text-indigo-700 shadow-sm transition hover:bg-indigo-50"
            >
              Voir l’annonce ↗
            </a>
          )}
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {infos.map(([label, value]) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <dt className="text-xs font-medium text-slate-500">{label}</dt>
            <dd className="mt-1.5 text-sm font-semibold text-slate-800">{value || "—"}</dd>
          </div>
        ))}
      </dl>

      <section className="card">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2>Description de l’offre</h2>
          {!o.description && (
            <Link
              href={`/offres/${id}?modifier=1`}
              className="text-sm font-semibold text-indigo-700 hover:text-indigo-900"
            >
              Ajouter une description
            </Link>
          )}
        </div>
        <p className="whitespace-pre-line text-sm leading-7 text-slate-600">
          {o.description ||
            "Aucune description pour le moment. Ajoutez le texte de l’annonce pour obtenir une analyse IA pertinente."}
        </p>
      </section>

      {o.notes && (
        <section className="card">
          <h2 className="mb-2">Notes personnelles</h2>
          <p className="whitespace-pre-line text-sm leading-6 text-slate-600">{o.notes}</p>
        </section>
      )}

      <section className="card space-y-6" id="analyse-section">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-indigo-600">
              Local AI · {localAiModel}
            </p>
            <h2 className="mt-1 text-xl">Analyse de votre candidature</h2>
            {a && (
              <p className="mt-1 text-sm text-slate-500">
                Modèle de cette analyse : {a.model ?? "inconnu (analyse antérieure)"}
              </p>
            )}
            <p className="mt-1 text-sm text-slate-500">
              Comparez l’annonce à votre CV maître et repérez les améliorations possibles.
            </p>
          </div>
          {a && (
            <span className="w-fit rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
              Analyse disponible
            </span>
          )}
        </div>

        {a ? (
          <>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl bg-indigo-50 p-5">
                <p className="text-sm font-medium text-indigo-800">Adéquation actuelle</p>
                <p className="mt-2 text-4xl font-bold tracking-tight text-indigo-950">
                  {a.score}
                  <span className="ml-1 text-base font-semibold text-indigo-600">/100</span>
                </p>
              </div>
              <div className="rounded-2xl bg-emerald-50 p-5">
                <p className="text-sm font-medium text-emerald-800">Après amélioration du CV</p>
                <p className="mt-2 text-4xl font-bold tracking-tight text-emerald-950">
                  {a.scoreApres}
                  <span className="ml-1 text-base font-semibold text-emerald-600">/100</span>
                </p>
              </div>
            </div>
            <p className="text-sm leading-6 text-slate-700">{a.justification}</p>

            <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-5">
              <h3 className="font-semibold text-indigo-950">Pistes d’amélioration du CV</h3>
              {a.modificationsCV.length ? (
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {a.modificationsCV.map((m, i) => (
                    <article key={i} className="rounded-xl border border-indigo-100 bg-white p-4">
                      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700">
                        {i + 1}. {m.section}
                      </p>
                      {m.avant && (
                        <p className="mt-3 text-sm text-slate-500 line-through">{m.avant}</p>
                      )}
                      <p className="mt-2 text-sm font-medium leading-6 text-emerald-800">
                        {m.apres}
                      </p>
                      <p className="mt-2 text-xs leading-5 text-slate-500">{m.raison}</p>
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-sm text-slate-600">
                  Aucune modification de CV détaillée n’est disponible pour cette analyse.
                </p>
              )}
            </div>

            <div className="grid gap-5 md:grid-cols-2">
              {points("En résumé", a.resume)}
              {points("Points forts", a.pointsForts)}
              {points("À renforcer", a.lacunes)}
              {points("Points à vérifier", a.incertitudes)}
            </div>
          </>
        ) : (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-5">
            {o.analysis && (
              <p className="mb-3 text-sm font-medium text-amber-800">
                L’analyse enregistrée n’est pas lisible. Relancez-la pour obtenir un nouveau
                résultat.
              </p>
            )}
            {!o.description && (
              <p className="mb-3 text-sm text-slate-600">
                Ajoutez la description complète de l’offre pour lancer l’analyse.
              </p>
            )}
            {!masterCv && (
              <p className="mb-3 text-sm text-slate-600">
                Importez d’abord votre CV maître dans{" "}
                <Link href="/cv" className="font-semibold text-indigo-700 underline">
                  Mes CV
                </Link>
                .
              </p>
            )}
            <form
              action={runAnalysis}
              className="flex flex-col items-start gap-3 sm:flex-row sm:items-center"
            >
              <input type="hidden" name="id" value={o.id} />
              <SubmitButton pendingText="Analyse en cours…" disabled={!canAnalyse}>
                Analyser avec Local AI
              </SubmitButton>
              {(!o.description || !masterCv) && (
                <Link
                  href={!o.description ? `/offres/${id}?modifier=1` : "/cv"}
                  className="text-sm font-semibold text-indigo-700 hover:text-indigo-900"
                >
                  {!o.description ? "Compléter l’offre" : "Importer mon CV"} →
                </Link>
              )}
            </form>
          </div>
        )}

        {a && (
          <form action={runAnalysis} className="border-t border-slate-100 pt-5">
            <input type="hidden" name="id" value={o.id} />
            <SubmitButton pendingText="Mise à jour de l’analyse…" disabled={!canAnalyse}>
              Actualiser l’analyse
            </SubmitButton>
            {!canAnalyse && (
              <p className="mt-2 text-xs text-slate-500">
                Une description et un CV maître sont nécessaires pour actualiser.
              </p>
            )}
          </form>
        )}
      </section>

      <details className="card group">
        <summary className="cursor-pointer list-none font-semibold text-slate-800">
          Historique des changements de statut{" "}
          <span className="ml-1 text-slate-400 group-open:hidden">+</span>
          <span className="ml-1 hidden text-slate-400 group-open:inline">−</span>
        </summary>
        {o.history.length ? (
          <ol className="mt-4 space-y-3 border-l border-slate-200 pl-5">
            {o.history.map((h) => (
              <li key={h.id} className="relative text-sm text-slate-600">
                <span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-indigo-400" />
                {h.at.toLocaleDateString("fr-FR")} · {h.status}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-slate-500">Aucun changement de statut enregistré.</p>
        )}
      </details>
    </div>
  );
}
