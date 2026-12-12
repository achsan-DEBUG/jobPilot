import Link from "next/link";
import { db, STATUSES } from "@/lib/db";
import { OfferForm } from "./form";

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

export default async function Offres({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { q = "", statut = "", tri = "date", vue = "", ajouter, erreur } = await searchParams;
  const term = q.trim();
  const offers = await db.jobOffer.findMany({
    where: {
      status: statut || undefined,
      OR: [{ title: { contains: term } }, { company: { contains: term } }],
    },
    orderBy:
      tri === "score"
        ? { score: "desc" }
        : tri === "entreprise"
          ? { company: "asc" }
          : { createdAt: "desc" },
  });
  const kanban = vue === "kanban";

  const badge = (status: string) => (
    <span
      className={`inline-flex rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${statusStyles[status] ?? statusStyles["Archivée"]}`}
    >
      {status}
    </span>
  );
  const offerCard = (o: (typeof offers)[number]) => (
    <Link
      key={o.id}
      href={`/offres/${o.id}`}
      className="group block rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold leading-5 text-slate-900 group-hover:text-indigo-700">
            {o.title}
          </h3>
          <p className="mt-1 text-sm text-slate-500">{o.company}</p>
        </div>
        {o.score !== null && o.score !== undefined && (
          <span className="shrink-0 rounded-lg bg-indigo-50 px-2 py-1 text-sm font-bold tabular-nums text-indigo-700">
            {o.score}
            <span className="text-xs font-medium text-indigo-500">/100</span>
          </span>
        )}
      </div>
      {(o.location || o.contract) && (
        <p className="mt-3 truncate text-xs text-slate-500">
          {[o.location, o.contract].filter(Boolean).join(" · ")}
        </p>
      )}
      <div className="mt-4 flex items-center justify-between gap-2">
        {badge(o.status)}
        <span className="text-xs text-slate-400">{o.createdAt.toLocaleDateString("fr-FR")}</span>
      </div>
    </Link>
  );

  return (
    <div className="space-y-7">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="mb-2 text-sm font-medium text-indigo-700">Votre pipeline</p>
          <h1>Offres et candidatures</h1>
          <p className="mt-2 text-sm text-slate-500">
            {offers.length} offre{offers.length > 1 ? "s" : ""} affichée
            {offers.length > 1 ? "s" : ""}
          </p>
        </div>
        <Link
          href="/offres?ajouter=1#nouvelle-offre"
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          + Ajouter une offre
        </Link>
      </header>

      {erreur && <p className="err">{erreur}</p>}

      <form className="card grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(220px,1fr)_minmax(180px,0.7fr)_minmax(160px,0.6fr)_minmax(140px,0.5fr)_auto] lg:items-end">
        <label className="text-xs font-semibold text-slate-600">
          Rechercher
          <input
            name="q"
            defaultValue={q}
            placeholder="Intitulé ou entreprise"
            className="mt-1.5"
          />
        </label>
        <label className="text-xs font-semibold text-slate-600">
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
        <label className="text-xs font-semibold text-slate-600">
          Trier par
          <select name="tri" defaultValue={tri} className="mt-1.5">
            <option value="date">Plus récentes</option>
            <option value="entreprise">Entreprise</option>
            <option value="score">Score IA</option>
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-600">
          Affichage
          <select name="vue" defaultValue={vue} className="mt-1.5">
            <option value="">Cartes</option>
            <option value="kanban">Kanban</option>
          </select>
        </label>
        <button className="w-full sm:col-span-2 lg:col-span-1">Appliquer</button>
      </form>

      {!offers.length ? (
        <section className="card">
          <div className="mx-auto max-w-xl py-5 text-center">
            <span
              className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-xl font-bold text-indigo-600"
              aria-hidden="true"
            >
              +
            </span>
            <h2 className="mt-4 text-xl">
              {q || statut ? "Aucun résultat" : "Votre première offre commence ici"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              {q || statut
                ? "Essayez une autre recherche ou réinitialisez les filtres."
                : "Ajoutez une annonce pour suivre votre candidature et lancer une analyse personnalisée."}
            </p>
            {q || statut ? (
              <Link
                href="/offres"
                className="mt-5 inline-flex font-semibold text-indigo-700 hover:text-indigo-900"
              >
                Effacer les filtres
              </Link>
            ) : (
              <Link
                href="/offres?ajouter=1#nouvelle-offre"
                className="mt-5 inline-flex rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
              >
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
                className="w-72 shrink-0 rounded-2xl border border-slate-200 bg-slate-100/70 p-3"
              >
                <div className="mb-3 flex items-center justify-between gap-2 px-1">
                  <h2 className="text-sm">{status}</h2>
                  <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-500">
                    {column.length}
                  </span>
                </div>
                <div className="space-y-3">
                  {column.map(offerCard)}
                  {!column.length && (
                    <p className="rounded-xl border border-dashed border-slate-300 px-3 py-5 text-center text-xs text-slate-400">
                      Aucune offre
                    </p>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <section aria-label="Liste des offres" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {offers.map(offerCard)}
        </section>
      )}

      <details
        id="nouvelle-offre"
        open={ajouter === "1" || !offers.length || Boolean(erreur)}
        className="card group"
      >
        <summary className="flex cursor-pointer list-none items-center justify-between gap-4">
          <span>
            <span className="block font-semibold text-slate-900">
              {offers.length ? "Ajouter une nouvelle offre" : "Ajouter une offre"}
            </span>
            <span className="mt-1 block text-sm text-slate-500">
              Enregistrez les informations de l’annonce et complétez-les plus tard.
            </span>
          </span>
          <span
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-lg font-semibold text-indigo-700 transition group-open:rotate-45"
            aria-hidden="true"
          >
            +
          </span>
        </summary>
        <div className="mt-6 border-t border-slate-100 pt-6">
          <OfferForm />
        </div>
      </details>
    </div>
  );
}
