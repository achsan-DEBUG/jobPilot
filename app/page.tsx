import Link from "next/link";
import { db, STATUSES } from "@/lib/db";
import { logger } from "@/lib/logger";
import { StatusBadge } from "./status-badge";
import { ScoreBadge } from "./score";
import {
  Icon,
  faArrowRight,
  faBriefcase,
  faChartLine,
  faChevronRight,
  faComments,
  faPaperPlane,
  faPlus,
} from "./fa-icons";
export const dynamic = "force-dynamic";
export default async function Dashboard() {
  logger.debug("Chargement du tableau de bord.");
  const all = await db.jobOffer
    .findMany({
      orderBy: { createdAt: "desc" },
      include: { history: true },
    })
    .catch((error: unknown) => {
      logger.error(
        "Échec du chargement du tableau de bord.",
        error instanceof Error ? error.name : "unknown",
      );
      throw error;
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
      color: "bg-indigo-100 dark:bg-indigo-950 text-indigo-700 dark:text-indigo-300",
      icon: faBriefcase,
    },
    {
      label: "Candidatures envoyées",
      value: sent.length,
      note: "en attente de réponse",
      href: "/offres?statut=Candidature%20envoy%C3%A9e",
      color: "bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-200",
      icon: faPaperPlane,
    },
    {
      label: "Entretiens",
      value: reached(["Entretien"]),
      note: "étape franchie",
      href: "/offres?statut=Entretien",
      color: "bg-sky-100 dark:bg-sky-950 text-sky-800 dark:text-sky-200",
      icon: faComments,
    },
    {
      label: "Taux de réponse",
      value: sent.length ? `${Math.round((100 * answered) / sent.length)} %` : "—",
      note: `${answered} réponse${answered > 1 ? "s" : ""} reçue${answered > 1 ? "s" : ""}`,
      href: "/offres",
      color: "bg-green-100 dark:bg-green-950 text-green-800 dark:text-green-200",
      icon: faChartLine,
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
          <h1>Votre recherche d’emploi</h1>
          <p className="section-description">
            Un aperçu clair de vos candidatures et de vos prochaines étapes.
          </p>
        </div>
        <Link href="/offres?ajouter=1#nouvelle-offre" className="button-primary">
          <Icon icon={faPlus} />
          Ajouter une offre
        </Link>
      </header>

      <section aria-label="Indicateurs clés" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => (
          <Link key={stat.label} href={stat.href} className="card card-hover group">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="data-label">{stat.label}</p>
                <p className="mt-3 text-3xl font-bold tracking-tight text-slate-950 dark:text-slate-50">
                  {stat.value}
                </p>
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300">
                  {stat.note}
                  <Icon
                    icon={faChevronRight}
                    className="text-[0.625rem] text-slate-600 dark:text-slate-300 group-hover:text-indigo-700 dark:group-hover:text-indigo-300"
                  />
                </p>
              </div>
              <span
                className={`flex h-10 w-10 items-center justify-center rounded-xl text-base ${stat.color}`}
              >
                <Icon icon={stat.icon} />
              </span>
            </div>
          </Link>
        ))}
      </section>

      {all.length === 0 ? (
        <section className="card flex flex-col items-start gap-4 bg-gradient-to-br from-white dark:from-slate-900 to-indigo-50/70 dark:to-indigo-950 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-indigo-700 dark:text-indigo-300">
              Votre espace est prêt
            </p>
            <h2 className="mt-2 text-xl">Commencez par ajouter une offre</h2>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-600 dark:text-slate-300">
              Centralisez les annonces qui vous intéressent, suivez leur avancement et obtenez une
              analyse adaptée à votre CV.
            </p>
          </div>
          <Link href="/offres?ajouter=1#nouvelle-offre" className="button-primary shrink-0">
            <Icon icon={faPlus} />
            Ajouter ma première offre
          </Link>
        </section>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.8fr)]">
          <section className="card">
            <div className="mb-6 flex items-center justify-between gap-3">
              <div>
                <h2>Votre pipeline</h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Répartition de vos offres par étape
                </p>
              </div>
              <Link
                href="/offres"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-indigo-200"
              >
                Tout voir
                <Icon icon={faArrowRight} />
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
                      <span className="font-medium text-slate-700 dark:text-slate-200 group-hover:text-indigo-700 dark:group-hover:text-indigo-300">
                        {status}
                      </span>
                      <span className="inline-flex items-center gap-2 tabular-nums text-slate-600 dark:text-slate-300">
                        {count}
                        <Icon
                          icon={faChevronRight}
                          className="text-xs text-slate-600 dark:text-slate-300 group-hover:text-indigo-700 dark:group-hover:text-indigo-300"
                        />
                      </span>
                    </div>
                    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full rounded-full bg-indigo-600 transition-all motion-reduce:transition-none"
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
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                  Les offres à traiter en priorité
                </p>
              </div>
              <span className="rounded-full bg-amber-100 dark:bg-amber-950 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-200">
                {nextSteps.length}
              </span>
            </div>
            {nextSteps.length ? (
              <div className="space-y-3">
                {nextSteps.map((o) => (
                  <Link
                    key={o.id}
                    href={`/offres/${o.id}`}
                    className="card-hover group flex items-center justify-between gap-3 rounded-lg border border-slate-300 dark:border-slate-700 p-3"
                  >
                    <div className="min-w-0">
                      <p className="break-words font-semibold text-slate-900 dark:text-slate-50">
                        {o.title}
                      </p>
                      <p className="mt-1 break-words text-sm text-slate-600 dark:text-slate-300">
                        {o.company}
                      </p>
                      <div className="mt-3">
                        <StatusBadge status={o.status} />
                      </div>
                    </div>
                    <Icon
                      icon={faChevronRight}
                      className="shrink-0 text-xs text-slate-600 dark:text-slate-300 group-hover:text-indigo-700 dark:group-hover:text-indigo-300"
                    />
                  </Link>
                ))}
              </div>
            ) : (
              <p className="rounded-xl bg-slate-50 dark:bg-slate-800 p-4 text-sm leading-6 text-slate-600 dark:text-slate-300">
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
            <div className="min-w-0">
              <h2>Offres récentes</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Les dernières annonces ajoutées à votre suivi
              </p>
            </div>
            <Link
              href="/offres"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-700 dark:text-indigo-300 hover:text-indigo-900 dark:hover:text-indigo-200"
            >
              Voir toutes
              <Icon icon={faArrowRight} />
            </Link>
          </div>
          <div className="divide-y divide-slate-100 dark:divide-slate-700">
            {all.slice(0, 5).map((o) => (
              <Link
                key={o.id}
                href={`/offres/${o.id}`}
                className="group flex flex-col gap-2 py-4 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800 motion-reduce:transition-none sm:flex-row sm:items-center sm:justify-between sm:px-2"
              >
                <div className="min-w-0">
                  <p className="break-words font-semibold text-slate-900 dark:text-slate-50">
                    {o.title}
                  </p>
                  <p className="mt-1 break-words text-sm text-slate-600 dark:text-slate-300">
                    {o.company}
                    {o.location ? ` · ${o.location}` : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-sm">
                  <StatusBadge status={o.status} />
                  {o.score !== null && o.score !== undefined && <ScoreBadge score={o.score} />}
                  <Icon
                    icon={faChevronRight}
                    className="hidden text-xs text-slate-600 dark:text-slate-300 group-hover:text-indigo-700 dark:group-hover:text-indigo-300 sm:inline"
                  />
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
