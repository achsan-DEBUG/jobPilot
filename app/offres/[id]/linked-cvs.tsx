"use client";

import Link from "next/link";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Icon, faArrowRight, faSpinner, faTrashCan } from "../../fa-icons";
import { deleteOfferCv } from "./actions";

export function LinkedCvs({
  offerId,
  cvs,
}: {
  offerId: number;
  cvs: { id: number; name: string; createdAt: string }[];
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function remove(id: number) {
    if (!confirm("Supprimer définitivement cette version du CV ?")) return;
    setBusy(id);
    setError("");
    setMessage("");
    try {
      const result = await deleteOfferCv({ id, offerId });
      if (result.error) setError(result.error);
      else {
        setMessage("CV supprimé.");
        router.refresh();
      }
    } catch {
      setError("Suppression impossible. Réessayez.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-3">
      {cvs.length ? (
        <ul className="space-y-3">
          {cvs.map((cv) => (
            <li
              key={cv.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700"
            >
              <div className="min-w-0">
                <Link
                  href={`/cv/${cv.id}`}
                  className="inline-flex items-center gap-2 break-words font-semibold text-indigo-700 hover:underline dark:text-indigo-300"
                >
                  {cv.name} <Icon icon={faArrowRight} aria-hidden="true" />
                </Link>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                  Créé le {cv.createdAt}
                </p>
              </div>
              <button
                type="button"
                className="button-danger"
                disabled={busy !== null}
                onClick={() => remove(cv.id)}
                aria-label={`Supprimer ${cv.name}`}
              >
                <Icon icon={busy === cv.id ? faSpinner : faTrashCan} aria-hidden="true" />
                {busy === cv.id ? "Suppression…" : "Supprimer"}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-slate-600 dark:text-slate-300">Aucun CV lié à cette offre.</p>
      )}
      {message && (
        <p role="status" className="ok">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="err">
          {error}
        </p>
      )}
    </div>
  );
}
