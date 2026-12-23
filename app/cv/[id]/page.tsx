import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { logger } from "@/lib/logger";
import { alignDiff, diffLines } from "@/lib/cv-diff";
import { newVersion, removeVersion } from "../actions";
import { SubmitButton } from "../../submit-button";
import { PersistentDisclosure } from "../../persistent-disclosure";
import { DeleteVersionButton } from "./delete-version-button";
import { ComparisonView } from "./comparison-view";
import { CvContentField } from "./cv-content-field";
import { PdfPanel } from "./pdf-panel";
import { Icon, faArrowLeft, faCodeCompare, faDownload, faFloppyDisk } from "../../fa-icons";

export default async function Version({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ avec?: string }>;
}) {
  logger.debug("Chargement du détail d’une version de CV.");
  const id = Number((await params).id),
    other = Number((await searchParams).avec);
  const all = await db.cVVersion
    .findMany({ orderBy: { createdAt: "desc" } })
    .catch((error: unknown) => {
      logger.error(
        "Échec du chargement des versions de CV.",
        error instanceof Error ? error.name : "unknown",
      );
      throw error;
    });
  const v = all.find((x) => x.id === id);
  if (!v) notFound();
  const ref = all.find((x) => x.id === other);
  const differences = ref ? diffLines(ref.content.split(/\r?\n/), v.content.split(/\r?\n/)) : [];
  const offers = await db.jobOffer
    .findMany({ orderBy: { createdAt: "desc" } })
    .catch((error: unknown) => {
      logger.error(
        "Échec du chargement des offres associées aux CV.",
        error instanceof Error ? error.name : "unknown",
      );
      throw error;
    });
  const relatedOffer = offers.find((o) => o.id === v.offerId);
  return (
    <div className="mx-auto max-w-5xl space-y-7">
      <Link
        href="/cv"
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-indigo-700 dark:hover:text-indigo-300"
      >
        <Icon icon={faArrowLeft} />
        Mes CV
      </Link>
      <header className="card flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {v.isMaster && (
              <span className="badge bg-green-100 dark:bg-green-950 text-green-950 dark:text-green-100">
                CV maître
              </span>
            )}
            {v.offerId && (
              <span className="badge bg-indigo-100 dark:bg-indigo-950 text-indigo-950 dark:text-indigo-100">
                Version ciblée
              </span>
            )}
          </div>
          <h1>{v.name}</h1>
          <p className="mt-2 break-words text-sm text-slate-600 dark:text-slate-300">
            Créé le {v.createdAt.toLocaleDateString("fr-FR")}
            {relatedOffer ? ` · liée à ${relatedOffer.title} chez ${relatedOffer.company}` : ""}
          </p>
        </div>
        <a href={`/cv/${v.id}/tex`} className="button-secondary shrink-0">
          <Icon icon={faDownload} />
          Télécharger le .tex
        </a>
      </header>

      <PersistentDisclosure
        panel="cv-pdf"
        summary={<h2>Aperçu et téléchargement PDF</h2>}
        defaultOpen
      >
        <PdfPanel id={v.id} />
      </PersistentDisclosure>

      {(all.length > 1 || ref) && (
        <PersistentDisclosure
          key={ref?.id}
          panel="cv-comparison"
          defaultOpen
          forceOpen={Boolean(ref)}
          summary={<h2>Comparer avec une autre version</h2>}
        >
          {all.length > 1 && (
            <>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                Les ajouts et suppressions seront mis en évidence.
              </p>
              <form className="mt-4 flex flex-col gap-3 sm:flex-row">
                <select name="avec" defaultValue={ref?.id ?? ""} aria-label="Version à comparer">
                  <option value="" disabled>
                    Choisir une version
                  </option>
                  {all
                    .filter((x) => x.id !== id)
                    .map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name} · {x.createdAt.toLocaleDateString("fr-FR")}
                      </option>
                    ))}
                </select>
                <button className="button-primary shrink-0">
                  <Icon icon={faCodeCompare} />
                  Comparer
                </button>
              </form>
            </>
          )}
          {ref && (
            <section className="mt-5 space-y-3">
              <h3 className="font-semibold">Différence entre les versions</h3>
              <ComparisonView
                referenceName={ref.name}
                currentName={v.name}
                lines={differences}
                rows={alignDiff(differences)}
              />
            </section>
          )}
        </PersistentDisclosure>
      )}

      <form key={v.id} action={newVersion} className="card space-y-4">
        <div>
          <h2>Créer une version adaptée</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Modifiez le contenu puis enregistrez-le comme une nouvelle version, sans écraser
            celle-ci.
          </p>
        </div>
        <label className="field-label">
          Nom de la version
          <input
            name="name"
            placeholder="Ex. CV – Développeur logiciel"
            required
            className="mt-1.5"
          />
        </label>
        <label className="field-label">
          Associer à une offre
          <select name="offerId" defaultValue={v.offerId ?? ""} className="mt-1.5">
            <option value="">Aucune offre associée</option>
            {offers.map((o) => (
              <option key={o.id} value={o.id}>
                {o.title}, {o.company}
              </option>
            ))}
          </select>
        </label>
        <CvContentField content={v.content} />
        <div className="flex flex-wrap gap-3">
          <SubmitButton icon={faFloppyDisk} pendingText="Enregistrement…">
            Enregistrer une nouvelle version
          </SubmitButton>
          {!v.isMaster && <DeleteVersionButton form="delete-cv-version" />}
        </div>
      </form>

      {!v.isMaster && (
        <form id="delete-cv-version" action={removeVersion} hidden>
          <input type="hidden" name="id" value={v.id} />
        </form>
      )}
    </div>
  );
}
