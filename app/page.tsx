import Link from "next/link";
import { db, STATUSES } from "@/lib/db";
export const dynamic = "force-dynamic";
export default async function Dashboard() {
  const all = await db.jobOffer.findMany({
    orderBy: { createdAt: "desc" },
    include: { history: true },
  });
  const reached = (s: string[]) =>
    all.filter((o) => o.history.some((h) => s.includes(h.status))).length;
  const sent = all.filter((o) => o.appliedAt);
  const answered = sent.filter((o) =>
    o.history.some((h) => ["Entretien", "Offre reçue", "Refus"].includes(h.status)),
  ).length;
  const stats = [
    {
      label: "Offres suivies",
      value: all.length,
      note: "dans votre espace",
      href: "/offres",
      color: "bg-indigo-100 text-indigo-700",
    },
    {
      label: "Candidatures envoyées",
      value: sent.length,
      note: "en attente de réponse",
      href: "/offres?statut=Candidature%20envoy%C3%A9e",
      color: "bg-sky-100 text-sky-700",
    },
    {
      label: "Entretiens",
      value: reached(["Entretien"]),
      note: "étape franchie",
      href: "/offres?statut=Entretien",
      color: "bg-violet-100 text-violet-700",
    },
    {
      label: "Taux de réponse",
      value: sent.length ? `${Math.round((100 * answered) / sent.length)} %` : "—",
      note: `${answered} réponse${answered > 1 ? "s" : ""} reçue${answered > 1 ? "s" : ""}`,
      href: "/offres",
      color: "bg-emerald-100 text-emerald-700",
    },
  ];
  const pipeline = STATUSES.filter((s) =>
    ["À analyser", "À postuler", "Candidature envoyée", "Entretien", "Offre reçue"].includes(s),
  );
  const nextSteps = all.filter((o) => ["À analyser", "À postuler"].includes(o.status)).slice(0, 4);

  return (
    <>
      <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <h2>Votre recherche d’emploi</h2>
          <p className="mt-2 text-sm text-slate-500">
            Un aperçu clair de vos candidatures et de vos prochaines étapes.
          </p>
        </div>
        <Link
          href="/offres?ajouter=1#nouvelle-offre"
          className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700"
        >
          + Ajouter une offre
        </Link>
      </header>

      <section aria-label="Indicateurs clés" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="card group transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-slate-500">{stat.label}</p>
                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-950">
                  {stat.value}
                </p>
                <p className="mt-1 text-xs text-slate-500">{stat.note}</p>
              </div>
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl text-sm font-bold ${stat.color}`}
                aria-hidden="true"
              >
                ↗
              </span>
            </div>
          </Link>
        ))}
      </section>

      {all.length === 0 ? (
        <section className="card flex flex-col items-start gap-4 bg-gradient-to-br from-white to-indigo-50/70 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-indigo-700">Votre espace est prêt</p>
            <h2 className="mt-2 text-xl">Commencez par ajouter une offre</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600">
              Centralisez les annonces qui vous intéressent, suivez leur avancement et obtenez une
              analyse adaptée à votre CV.
            </p>
          </div>
          <Link
            href="/offres?ajouter=1#nouvelle-offre"
            className="shrink-0 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            Ajouter ma première offre
          </Link>
        </section>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.8fr)]">
          <section className="card">
            <div className="mb-6 flex items-center justify-between gap-3">
              <div>
                <h2>Votre pipeline</h2>
                <p className="mt-1 text-sm text-slate-500">Répartition de vos offres par étape</p>
              </div>
              <Link
                href="/offres"
                className="text-sm font-semibold text-indigo-700 hover:text-indigo-900"
              >
                Tout voir →
              </Link>
            </div>
            <div className="space-y-5">
              {pipeline.map((status) => {
                const count = all.filter((o) => o.status === status).length;
                const percentage = all.length ? Math.round((count / all.length) * 100) : 0;
                return (
                  <Link
                    key={status}
                    href={`/offres?statut=${encodeURIComponent(status)}`}
                    className="group block"
                  >
                    <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                      <span className="font-medium text-slate-700 group-hover:text-indigo-700">
                        {status}
                      </span>
                      <span className="tabular-nums text-slate-500">{count}</span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-indigo-500 transition-all"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </Link>
                );
              })}
            </div>
          </section>

          <section className="card">
            <div className="mb-5 flex items-center justify-between gap-3">
              <div>
                <h2>À faire ensuite</h2>
                <p className="mt-1 text-sm text-slate-500">Les offres à traiter en priorité</p>
              </div>
              <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold text-amber-800">
                {nextSteps.length}
              </span>
            </div>
            {nextSteps.length ? (
              <div className="space-y-3">
                {nextSteps.map((o) => (
                  <Link
                    key={o.id}
                    href={`/offres/${o.id}`}
                    className="block rounded-xl border border-slate-100 p-3 transition hover:border-indigo-200 hover:bg-indigo-50/50"
                  >
                    <p className="font-semibold text-slate-900">{o.title}</p>
                    <p className="mt-1 text-sm text-slate-500">{o.company}</p>
                    <p className="mt-2 text-xs font-medium text-indigo-700">{o.status} →</p>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 p-4 text-sm leading-6 text-slate-600">
                Rien à traiter pour le moment. Ajoutez une offre ou vérifiez vos candidatures
                envoyées.
              </p>
            )}
          </section>
        </div>
      )}

      {all.length > 0 && (
        <section className="card">
          <div className="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2>Offres récentes</h2>
              <p className="mt-1 text-sm text-slate-500">
                Les dernières annonces ajoutées à votre suivi
              </p>
            </div>
            <Link
              href="/offres"
              className="text-sm font-semibold text-indigo-700 hover:text-indigo-900"
            >
              Voir toutes →
            </Link>
          </div>
          <div className="divide-y divide-slate-100">
            {all.slice(0, 5).map((o) => (
              <Link
                key={o.id}
                href={`/offres/${o.id}`}
                className="flex flex-col gap-2 py-4 transition hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between sm:px-2"
              >
                <div>
                  <p className="font-semibold text-slate-900">{o.title}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {o.company}
                    {o.location ? ` · ${o.location}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-sm">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                    {o.status}
                  </span>
                  {o.score !== null && o.score !== undefined && (
                    <span className="font-semibold text-indigo-700">{o.score}/100</span>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
