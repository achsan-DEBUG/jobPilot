"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { z } from "zod";
import { renderStatusSchema, type RenderStatus } from "@/lib/cv-render-model";
import { Icon, faDownload, faEye, faFilePdf, faSpinner } from "../../fa-icons";

const PdfViewer = dynamic(() => import("./pdf-viewer").then((module) => module.PdfViewer), {
  ssr: false,
});
const labels: Record<RenderStatus["state"], string> = {
  missing: "Non généré",
  pending: "Génération en attente…",
  rendering: "Génération en cours…",
  ready: "À jour",
  failed: "Échec de génération",
  stale: "À régénérer",
  unavailable: "Moteur indisponible",
};

export function PdfPanel({ id }: { id: number }) {
  const [status, setStatus] = useState<RenderStatus | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    async function poll() {
      try {
        const response = await fetch(`/cv/${id}/pdf?status`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Impossible de lire l’état du PDF.");
        const next = renderStatusSchema.parse(await response.json());
        if (controller.signal.aborted) return;
        setStatus(next);
        setError("");
        if (next.state === "pending" || next.state === "rendering") timer = setTimeout(poll, 1500);
      } catch (e) {
        if (!controller.signal.aborted)
          setError(e instanceof Error ? e.message : "Impossible de lire l’état du PDF.");
      }
    }
    void poll();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [id, refresh]);

  async function generate() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/cv/${id}/pdf`, { method: "POST" });
      const result = z
        .object({ accepted: z.boolean().optional(), error: z.string().optional() })
        .parse(await response.json());
      if (!response.ok || !result.accepted)
        throw new Error(result.error || "La génération PDF a échoué.");
      setRefresh((value) => value + 1);
    } catch (e) {
      setError(e instanceof Error ? e.message : "La génération PDF a échoué.");
    } finally {
      setBusy(false);
    }
  }
  const pending = busy || status?.state === "pending" || status?.state === "rendering";

  return (
    <div className="space-y-4">
      <p className="text-sm text-slate-600 dark:text-slate-300">
        Cet aperçu correspond à la version enregistrée. Les modifications non enregistrées du champ
        LaTeX n’y figurent pas.
      </p>
      <p role="status" className="text-sm font-medium">
        {status ? labels[status.state] : "Vérification du PDF…"}
        {status?.generatedAt &&
          ` · Généré le ${new Date(status.generatedAt).toLocaleString("fr-FR")}`}
      </p>
      {(status?.state === "stale" || (status?.hasPdf && status.state !== "ready")) && (
        <p className="text-sm">
          Le dernier PDF reste téléchargeable, mais n’est pas confirmé à jour.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="button-primary"
          disabled={pending || !status || status.state === "unavailable"}
          aria-busy={pending}
          onClick={generate}
        >
          <Icon
            icon={pending ? faSpinner : faFilePdf}
            spinPulse={pending}
            className="motion-reduce:!animate-none"
            aria-hidden="true"
          />
          {pending
            ? "Génération en cours…"
            : status?.state === "ready"
              ? "Vérifier le PDF"
              : "Générer le PDF"}
        </button>
        {status?.hasPdf && (
          <>
            <button
              type="button"
              className="button-secondary"
              aria-expanded={preview}
              aria-controls={`cv-pdf-preview-${id}`}
              onClick={() => setPreview((value) => !value)}
            >
              <Icon icon={faEye} aria-hidden="true" />{" "}
              {preview ? "Masquer l’aperçu" : "Afficher l’aperçu"}
            </button>
            <a className="button-secondary" href={`/cv/${id}/pdf?download`}>
              <Icon icon={faDownload} aria-hidden="true" /> Télécharger le PDF
            </a>
          </>
        )}
        {error && (
          <button
            type="button"
            className="button-secondary"
            onClick={() => setRefresh((value) => value + 1)}
          >
            <Icon icon={faEye} aria-hidden="true" /> Actualiser l’état
          </button>
        )}
      </div>
      {(error || status?.error) && (
        <p role="alert" className="err">
          {error || status?.error}
        </p>
      )}
      <div id={`cv-pdf-preview-${id}`}>
        {preview && status?.hasPdf && (
          <PdfViewer url={`/cv/${id}/pdf?v=${encodeURIComponent(status.generatedAt ?? "")}`} />
        )}
      </div>
    </div>
  );
}
