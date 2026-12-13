import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Analysis } from "@/lib/analysis";
import { logger } from "@/lib/logger";
import { localAiModel } from "@/lib/ollama";
import { remove, runAnalysis } from "../../actions";
import { OfferForm } from "../form";
import { SubmitButton } from "../../submit-button";
import { StatusBadge } from "../../status-badge";
import { ScorePanel } from "../../score";
import { PersistentDisclosure } from "../../persistent-disclosure";
import {
  Icon,
  faArrowLeft,
  faArrowRight,
  faArrowUpRightFromSquare,
  faChevronDown,
  faPen,
  faPlus,
  faRotate,
  faTrashCan,
  faWandMagicSparkles,
  faXmark,
} from "../../fa-icons";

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
        <Link
          href={`/offres/${id}`}
          className="inline-flex items-center gap-2 text-sm text-indigo-700 dark:text-indigo-300"
        >
          <Icon icon={faXmark} />
          Annuler
        </Link>
        <h1>Modifier l’offre</h1>
        {erreur && <p className="err">{erreur}</p>}
        <OfferForm o={o} />
        <form action={remove} className="flex flex-wrap items-center gap-3 text-sm">
          <input type="hidden" name="id" value={o.id} />
          <label>
            <input type="checkbox" required /> Confirmer la suppression
          </label>
          <button className="button-danger">
            <Icon icon={faTrashCan} />
            Supprimer
          </button>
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/offres"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-300"
        >
          <Icon icon={faArrowLeft} />
          Toutes les offres
        </Link>
        <Link href={`/offres/${id}?modifier=1`} className="button-secondary">
          <Icon icon={faPen} />
          Modifier l’offre
        </Link>
      </div>

      {ok && <p className="ok">Offre enregistrée.</p>}
      {analyse && <p className="ok">Analyse enregistrée avec succès.</p>}
      {erreur && <p className="err">{erreur}</p>}

      <header className="card border-indigo-200 dark:border-indigo-800 bg-gradient-to-br from-white dark:from-slate-900 to-indigo-100/60 dark:to-indigo-950 sm:p-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-start">
          <div className="min-w-0">
            <div className="mb-3">
              <StatusBadge status={o.status} />
            </div>
            <h1>{o.title}</h1>
            <p className="mt-2 break-words text-lg font-medium text-slate-700 dark:text-slate-200">
              {o.company}
            </p>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              Ajoutée le {o.createdAt.toLocaleDateString("fr-FR")}
            </p>
          </div>
          {o.url && (
            <a
              href={o.url}
              target="_blank"
              rel="noopener noreferrer"
              className="button-secondary shrink-0"
            >
              <Icon icon={faArrowUpRightFromSquare} />
              Voir l’annonce
              <span className="sr-only">(nouvel onglet)</span>
            </a>
          )}
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        {infos.map(([label, value]) => (
          <div
            key={label}
            className="min-w-0 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-sm"
          >
            <dt className="data-label">{label}</dt>
            <dd className="data-value">{value || "—"}</dd>
          </div>
        ))}
      </dl>

      <PersistentDisclosure
        panel="offer-description"
        summary={<h2 id="offer-description-heading">Description de l’offre</h2>}
      >
        <div className="space-y-3">
          {!o.description && (
            <Link
              href={`/offres/${id}?modifier=1`}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-indigo-200"
            >
              <Icon icon={faPlus} />
              Ajouter une description
            </Link>
          )}
          <textarea
            aria-labelledby="offer-description-heading"
            readOnly
            rows={22}
            value={
              o.description ||
              "Aucune description pour le moment. Ajoutez le texte de l’annonce pour obtenir une analyse IA pertinente."
            }
            className="block max-h-[min(34rem,60vh)] overflow-y-auto whitespace-pre-wrap break-words font-mono text-xs"
          />
        </div>
      </PersistentDisclosure>

      {o.notes && (
        <PersistentDisclosure panel="offer-notes" defaultOpen summary={<h2>Notes personnelles</h2>}>
          <p className="whitespace-pre-line text-sm leading-6 text-slate-600 dark:text-slate-300">
            {o.notes}
          </p>
        </PersistentDisclosure>
      )}

      <PersistentDisclosure
        panel="offer-analysis"
        defaultOpen
        id="analyse-section"
        summary={
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div>
              <p className="eyebrow">Local AI · {localAiModel}</p>
              <h2 className="mt-1 text-xl">Analyse de votre candidature</h2>
              {a && (
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Modèle de cette analyse : {a.model ?? "inconnu (analyse antérieure)"}
                </p>
              )}
              <p className="section-description">
                Comparez l’annonce à votre CV maître et repérez les améliorations possibles.
              </p>
            </div>
            {a && (
              <span className="badge bg-green-100 dark:bg-green-950 text-green-950 dark:text-green-100">
                Analyse disponible
              </span>
            )}
          </div>
        }
      >
        <div className="space-y-6">
          {a ? (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                <ScorePanel label="Adéquation actuelle" score={a.score} />
                <ScorePanel label="Après amélioration du CV" score={a.scoreApres} />
              </div>
              <p className="text-sm leading-6 text-slate-700 dark:text-slate-200">
                {a.justification}
              </p>

              <div className="rounded-2xl border border-indigo-100 dark:border-indigo-800 bg-indigo-50/70 dark:bg-indigo-950 p-5">
                <h3 className="font-semibold text-indigo-950 dark:text-indigo-100">
                  Pistes d’amélioration du CV
                </h3>
                {a.modificationsCV.length ? (
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    {a.modificationsCV.map((m, i) => (
                      <article
                        key={i}
                        className="rounded-xl border border-indigo-100 dark:border-indigo-800 bg-white dark:bg-slate-900 p-4"
                      >
                        <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                          {i + 1}. {m.section}
                        </p>
                        {m.avant && (
                          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300 line-through">
                            {m.avant}
                          </p>
                        )}
                        <p className="mt-2 text-sm font-medium leading-6 text-green-800 dark:text-green-200">
                          {m.apres}
                        </p>
                        <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">
                          {m.raison}
                        </p>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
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
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-5">
              {o.analysis && (
                <p className="mb-3 text-sm font-medium text-amber-800 dark:text-amber-200">
                  L’analyse enregistrée n’est pas lisible. Relancez-la pour obtenir un nouveau
                  résultat.
                </p>
              )}
              {!o.description && (
                <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
                  Ajoutez la description complète de l’offre pour lancer l’analyse.
                </p>
              )}
              {!masterCv && (
                <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">
                  Importez d’abord votre CV maître dans{" "}
                  <Link
                    href="/cv"
                    className="inline-flex items-center gap-1 font-semibold text-indigo-700 dark:text-indigo-300 underline"
                  >
                    Mes CV
                    <Icon icon={faArrowRight} className="text-xs" />
                  </Link>
                  .
                </p>
              )}
              <form
                action={runAnalysis}
                className="flex flex-col items-start gap-3 sm:flex-row sm:items-center"
              >
                <input type="hidden" name="id" value={o.id} />
                <SubmitButton
                  icon={faWandMagicSparkles}
                  pendingText="Analyse en cours…"
                  disabled={!canAnalyse}
                >
                  Analyser avec Local AI
                </SubmitButton>
                {(!o.description || !masterCv) && (
                  <Link
                    href={!o.description ? `/offres/${id}?modifier=1` : "/cv"}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-indigo-200"
                  >
                    {!o.description ? "Compléter l’offre" : "Importer mon CV"}
                    <Icon icon={faArrowRight} />
                  </Link>
                )}
              </form>
            </div>
          )}

          {a && (
            <form
              action={runAnalysis}
              className="border-t border-slate-100 dark:border-slate-700 pt-5"
            >
              <input type="hidden" name="id" value={o.id} />
              <SubmitButton
                icon={faRotate}
                pendingText="Mise à jour de l’analyse…"
                disabled={!canAnalyse}
              >
                Actualiser l’analyse
              </SubmitButton>
              {!canAnalyse && (
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                  Une description et un CV maître sont nécessaires pour actualiser.
                </p>
              )}
            </form>
          )}
        </div>
      </PersistentDisclosure>

      <details className="card group">
        <summary className="disclosure-summary">
          Historique des changements de statut
          <Icon
            icon={faChevronDown}
            className="text-indigo-700 dark:text-indigo-300 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          />
        </summary>
        {o.history.length ? (
          <ol className="mt-4 space-y-3 border-l border-slate-200 dark:border-slate-700 pl-5">
            {o.history.map((h) => (
              <li key={h.id} className="relative text-sm text-slate-600 dark:text-slate-300">
                <span className="absolute -left-[25px] top-1.5 h-2 w-2 rounded-full bg-indigo-400" />
                {h.at.toLocaleDateString("fr-FR")} · {h.status}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
            Aucun changement de statut enregistré.
          </p>
        )}
      </details>
    </div>
  );
}
