import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { newVersion, removeVersion } from "../actions";
import { SubmitButton } from "../../submit-button";
import { PersistentDisclosure } from "../../persistent-disclosure";
import {
  Icon,
  faArrowLeft,
  faArrowRight,
  faCodeCompare,
  faDownload,
  faFloppyDisk,
  faTrashCan,
} from "../../fa-icons";

function diff(a: string[], b: string[]) {
  const t = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1]);
  const out: [string, string][] = [];
  let i = 0,
    j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push([" ", a[i]]);
      i++;
      j++;
    } else if (j < b.length && (i === a.length || t[i][j + 1] >= t[i + 1][j]))
      out.push(["+", b[j++]]);
    else out.push(["-", a[i++]]);
  }
  return out;
}
export default async function Version({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ avec?: string }>;
}) {
  const id = Number((await params).id),
    other = Number((await searchParams).avec);
  const all = await db.cVVersion.findMany({ orderBy: { createdAt: "desc" } });
  const v = all.find((x) => x.id === id);
  if (!v) notFound();
  const ref = all.find((x) => x.id === other);
  const offers = await db.jobOffer.findMany({ orderBy: { createdAt: "desc" } });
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

      {all.length > 1 && (
        <PersistentDisclosure
          panel="cv-comparison"
          defaultOpen
          summary={<h2>Comparer avec une autre version</h2>}
        >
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
        </PersistentDisclosure>
      )}

      {ref && (
        <PersistentDisclosure
          key={ref.id}
          panel="cv-diff"
          forceOpen
          summary={<h2>Différence entre les versions</h2>}
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                {ref.name}
                <Icon icon={faArrowRight} />
                <span className="sr-only">vers</span>
                {v.name}
              </p>
            </div>
            <div className="flex gap-3 text-xs font-medium">
              <span className="text-green-800 dark:text-green-200">+ Ajouté</span>
              <span className="text-red-700 dark:text-red-300">− Supprimé</span>
            </div>
          </div>
          <div className="max-h-[34rem] overflow-auto rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 p-3">
            {diff(ref.content.split(/\r?\n/), v.content.split(/\r?\n/)).map(([mark, line], i) => (
              <div
                key={i}
                className={`whitespace-pre-wrap break-all px-2 py-0.5 font-mono text-xs leading-5 ${mark === "+" ? "bg-green-100 dark:bg-green-950 text-green-900 dark:text-green-100" : mark === "-" ? "bg-red-100 dark:bg-red-950 text-red-900 dark:text-red-100" : "text-slate-600 dark:text-slate-300"}`}
              >
                <span className="mr-2 inline-block w-3 select-none font-bold">{mark}</span>
                {line || " "}
              </div>
            ))}
          </div>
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
        <label className="field-label">
          Contenu LaTeX
          <textarea
            name="content"
            rows={22}
            defaultValue={v.content}
            className="mt-1.5 font-mono text-xs"
          />
        </label>
        <SubmitButton icon={faFloppyDisk} pendingText="Enregistrement…">
          Enregistrer une nouvelle version
        </SubmitButton>
      </form>

      {!v.isMaster && (
        <form
          action={removeVersion}
          className="flex flex-col justify-between gap-4 rounded-2xl border border-red-200 dark:border-red-800 bg-red-50/60 dark:bg-red-950 p-5 sm:flex-row sm:items-center"
        >
          <div>
            <p className="text-sm font-semibold text-red-900 dark:text-red-100">
              Supprimer cette version
            </p>
            <p className="mt-1 text-xs text-red-700 dark:text-red-300">
              Cette action est définitive.
            </p>
          </div>
          <input type="hidden" name="id" value={v.id} />
          <label className="flex items-center gap-2 text-sm text-red-900 dark:text-red-100">
            <input type="checkbox" required /> Confirmer
          </label>
          <button className="button-danger">
            <Icon icon={faTrashCan} />
            Supprimer
          </button>
        </form>
      )}
    </div>
  );
}
