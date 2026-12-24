import Link from "next/link";
import { db, STATUSES } from "@/lib/db";
import { or } from "@prisma/orm-sqlite/orm-client";
import { logger } from "@/lib/logger";
import { OfferForm } from "./form";
import { StatusBadge } from "../status-badge";
import { ScoreBadge } from "../score";
import {
  Icon,
  faBriefcase,
  faChevronDown,
  faChevronRight,
  faFilter,
  faFilterCircleXmark,
  faPlus,
} from "../fa-icons";

export default async function Offres({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  logger.debug("Chargement de la liste des offres.");
  const { q = "", statut = "", tri = "date", vue = "", ajouter, erreur } = await searchParams;
  const term = q.trim();
  const offers = await Promise.resolve(
    db.orm.JobOffer.with((query) => statut && query.where({ status: statut }))
      .with(
        (query) =>
          term &&
          query.where((offer) =>
            or(offer.title.like(`%${term}%`), offer.company.like(`%${term}%`)),
          ),
      )
      .orderBy((offer) =>
        tri === "score"
          ? offer.score.desc()
          : tri === "entreprise"
            ? offer.company.asc()
            : offer.createdAt.desc(),
      )
      .all(),
  ).catch((error: unknown) => {
    logger.error(
      "Échec du chargement de la liste des offres.",
      error instanceof Error ? error.name : "unknown",
    );
    throw error;
  });
  const kanban = vue === "kanban";

  const offerCard = (o: (typeof offers)[number]) => (
    <Link
      key={o.id}
      href={`/offres/${o.id}`}
      className="card-hover group block rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="break-words font-semibold leading-5 text-slate-900 dark:text-slate-50 group-hover:text-indigo-700 dark:group-hover:text-indigo-300">
            {o.title}
          </h3>
          <p className="mt-1 break-words text-sm text-slate-600 dark:text-slate-300">{o.company}</p>
        </div>
        {o.score !== null && o.score !== undefined && <ScoreBadge score={o.score} />}
      </div>
      {(o.location || o.contract) && (
        <p className="mt-3 break-words text-xs text-slate-600 dark:text-slate-300">
          {[o.location, o.contract].filter(Boolean).join(" · ")}
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <StatusBadge status={o.status} />
        <span className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
          {o.createdAt.toLocaleDateString("fr-FR")}
          <Icon
            icon={faChevronRight}
            className="group-hover:text-indigo-700 dark:group-hover:text-indigo-300"
          />
        </span>
      </div>
    </Link>
  );

  return (
    <div className="space-y-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow mb-2">Votre pipeline</p>
          <h1>Offres et candidatures</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
            {offers.length} offre{offers.length > 1 ? "s" : ""} affichée
            {offers.length > 1 ? "s" : ""}
          </p>
        </div>
        <Link href="/offres?ajouter=1#nouvelle-offre" className="button-primary">
          <Icon icon={faPlus} />
          Ajouter une offre
        </Link>
      </header>

      {erreur && <p className="err">{erreur}</p>}

      <form className="card grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(220px,1fr)_minmax(180px,0.7fr)_minmax(160px,0.6fr)_minmax(140px,0.5fr)_auto] xl:items-end">
        <label className="field-label">
          Rechercher
          <input
            name="q"
            defaultValue={q}
            placeholder="Intitulé ou entreprise"
            className="mt-1.5"
          />
        </label>
        <label className="field-label">
          Statut
          <select name="statut" defaultValue={statut} className="mt-1.5">
            <option value="">Tous les statuts</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <label className="field-label">
          Trier par
          <select name="tri" defaultValue={tri} className="mt-1.5">
            <option value="date">Plus récentes</option>
            <option value="entreprise">Entreprise</option>
            <option value="score">Score IA</option>
          </select>
        </label>
        <label className="field-label">
          Affichage
          <select name="vue" defaultValue={vue} className="mt-1.5">
            <option value="">Cartes</option>
            <option value="kanban">Kanban</option>
          </select>
        </label>
        <button className="button-primary w-full sm:col-span-2 xl:col-span-1">
          <Icon icon={faFilter} />
          Appliquer
        </button>
      </form>

      {!offers.length ? (
        <section className="card">
          <div className="mx-auto max-w-xl py-5 text-center">
            <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-xl text-indigo-700 dark:text-indigo-300">
              <Icon icon={faBriefcase} />
            </span>
            <h2 className="mt-4 text-xl">
              {q || statut ? "Aucun résultat" : "Votre première offre commence ici"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600 dark:text-slate-300">
              {q || statut
                ? "Essayez une autre recherche ou réinitialisez les filtres."
                : "Ajoutez une annonce pour suivre votre candidature et lancer une analyse personnalisée."}
            </p>
            {q || statut ? (
              <Link
                href="/offres"
                className="mt-5 inline-flex items-center gap-2 font-semibold text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-indigo-200"
              >
                <Icon icon={faFilterCircleXmark} />
                Effacer les filtres
              </Link>
            ) : (
              <Link href="/offres?ajouter=1#nouvelle-offre" className="button-primary mt-5">
                <Icon icon={faPlus} />
                Ajouter une offre
              </Link>
            )}
          </div>
        </section>
      ) : kanban ? (
        <div className="flex gap-4 overflow-x-auto pb-3">
          {STATUSES.map((status) => {
            const column = offers.filter((o) => o.status === status);
            return (
              <section
                key={status}
                className="w-72 shrink-0 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-100/70 dark:bg-slate-800 p-3"
              >
                <div className="mb-3 flex items-center justify-between gap-2 px-1">
                  <h2 className="text-sm">{status}</h2>
                  <span className="rounded-full bg-white dark:bg-slate-900 px-2 py-0.5 text-xs font-semibold text-slate-600 dark:text-slate-300">
                    {column.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {column.map(offerCard)}
                  {!column.length && (
                    <p className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 px-3 py-5 text-center text-xs text-slate-600 dark:text-slate-300">
                      Aucune offre
                    </p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <section
          aria-label="Liste des offres"
          className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3"
        >
          {offers.map(offerCard)}
        </section>
      )}

      <details
        id="nouvelle-offre"
        open={ajouter === "1" || !offers.length || Boolean(erreur)}
        className="card group"
      >
        <summary className="disclosure-summary">
          <span>
            <span className="block font-semibold text-slate-900 dark:text-slate-50">
              {offers.length ? "Ajouter une nouvelle offre" : "Ajouter une offre"}
            </span>
            <span className="mt-1 block text-sm text-slate-600 dark:text-slate-300">
              Enregistrez les informations de l’annonce et complétez-les plus tard.
            </span>
          </span>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-100 dark:bg-indigo-950 text-indigo-800 dark:text-indigo-200">
            <Icon
              icon={faChevronDown}
              className="transition-transform group-open:rotate-180 motion-reduce:transition-none"
            />
          </span>
        </summary>
        <div className="mt-6 border-t border-slate-100 dark:border-slate-700 pt-6">
          <OfferForm />
        </div>
      </details>
    </div>
  );
}
