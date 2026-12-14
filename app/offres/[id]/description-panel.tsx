"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkBreaks from "remark-breaks";
import { z } from "zod";
import {
  Icon,
  faCode,
  faCopy,
  faEye,
  faFloppyDisk,
  faSpinner,
  faWandMagicSparkles,
} from "../../fa-icons";
import { saveDescription } from "../../actions";
import { useOfferDraft } from "./draft-guard";

export function DescriptionPanel({ id, description }: { id: number; description: string }) {
  const router = useRouter();
  const modeName = useId();
  const [saved, setSaved] = useState(description);
  const [draft, setDraft] = useState(description);
  const [mode, setMode] = useState<"preview" | "source">("preview");
  const [proposal, setProposal] = useState<string | null>(null);
  const [busy, setBusy] = useState<"format" | "save" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const preview = useRef<HTMLDivElement>(null);
  const requestId = useRef(0);
  const alive = useRef(true);
  const dirty = draft !== saved || proposal !== null;
  useOfferDraft("description", dirty || busy !== null);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  async function format() {
    const request = ++requestId.current;
    setBusy("format");
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/offres/format", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, description: draft }),
      });
      const result = z
        .object({ description: z.string().optional(), error: z.string().optional() })
        .parse(await response.json());
      if (request !== requestId.current || !alive.current) return;
      if (!response.ok || result.description === undefined) {
        throw new Error(result.error || "La mise en forme a échoué.");
      }
      setProposal(result.description);
    } catch (e) {
      if (request === requestId.current && alive.current) {
        setError(e instanceof Error ? e.message : "La mise en forme a échoué.");
      }
    } finally {
      if (request === requestId.current && alive.current) setBusy(null);
    }
  }

  async function save(value: string) {
    setBusy("save");
    setError("");
    setMessage("");
    try {
      const result = await saveDescription({ id, description: value, expected: saved });
      if (result.error) {
        setError(result.error);
        return;
      }
      setSaved(value);
      setDraft(value);
      setProposal(null);
      setMessage("Description enregistrée.");
      router.refresh();
    } catch {
      setError("L’enregistrement a échoué. Réessayez sans fermer cette page.");
    } finally {
      setBusy(null);
    }
  }

  async function copy() {
    setError("");
    setMessage("");
    try {
      if (mode === "source") {
        await navigator.clipboard.writeText(proposal ?? draft);
      } else {
        if (
          !preview.current ||
          !navigator.clipboard?.write ||
          typeof ClipboardItem === "undefined"
        ) {
          throw new Error("La copie enrichie n’est pas disponible dans ce navigateur.");
        }
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/html": new Blob([preview.current.innerHTML], { type: "text/html" }),
            "text/plain": new Blob([preview.current.innerText], { type: "text/plain" }),
          }),
        ]);
      }
      setMessage("Description copiée.");
    } catch (e) {
      setError(e instanceof Error ? `Copie impossible : ${e.message}` : "Copie impossible.");
    }
  }

  const visible = proposal ?? draft;
  return (
    <div className="space-y-4">
      <fieldset className="inline-flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
        <legend className="sr-only">Affichage de la description</legend>
        {(
          [
            { value: "preview", label: "Aperçu", icon: faEye },
            { value: "source", label: "Source Markdown", icon: faCode },
          ] as const
        ).map(({ value, label, icon }) => (
          <label key={value} title={label} className="cursor-pointer">
            <input
              type="radio"
              name={modeName}
              value={value}
              checked={mode === value}
              onChange={() => setMode(value)}
              className="peer sr-only"
            />
            <span className="flex size-9 items-center justify-center rounded-md text-sm text-slate-700 hover:bg-slate-200 peer-checked:bg-white peer-checked:text-indigo-700 peer-checked:shadow-sm peer-checked:ring-1 peer-checked:ring-slate-300 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-600 dark:text-slate-200 dark:hover:bg-slate-700 dark:peer-checked:bg-slate-700 dark:peer-checked:text-indigo-200 dark:peer-checked:ring-slate-500 dark:peer-focus-visible:outline-indigo-400">
              <Icon icon={icon} aria-hidden="true" />
            </span>
            <span className="sr-only">{label}</span>
          </label>
        ))}
      </fieldset>
      {proposal !== null && (
        <p className="text-sm font-medium">
          Proposition de mise en forme : acceptez pour enregistrer ou refusez pour conserver votre
          texte.
        </p>
      )}
      {mode === "source" && (
        <label htmlFor="offer-description-source" className="sr-only">
          Description en Markdown
        </label>
      )}
      <div className="relative">
        <button
          type="button"
          className="absolute right-5 top-3 z-10 inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 shadow-sm transition-colors hover:border-indigo-400 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
          onClick={copy}
          disabled={!visible}
          aria-label="Copier la description"
          title="Copier la description"
        >
          <Icon icon={faCopy} aria-hidden="true" />
        </button>
        {mode === "source" ? (
          <textarea
            id="offer-description-source"
            value={visible}
            onChange={(event) => setDraft(event.target.value)}
            disabled={busy !== null}
            readOnly={proposal !== null}
            maxLength={30000}
            rows={22}
            className="block max-h-[min(34rem,60vh)] overflow-y-auto whitespace-pre-wrap break-words pr-13 font-mono text-xs"
          />
        ) : (
          <div
            ref={preview}
            className="max-h-[min(34rem,60vh)] overflow-auto break-words rounded-lg border border-slate-300 bg-white p-4 pr-13 text-sm leading-6 dark:border-slate-600 dark:bg-slate-800 [&_a]:text-indigo-700 [&_a]:underline dark:[&_a]:text-indigo-300 [&_h3]:mt-4 [&_h3]:font-bold [&_li]:ml-6 [&_ol]:list-decimal [&_p]:my-2 [&_ul]:list-disc"
          >
            {visible ? (
              <ReactMarkdown
                remarkPlugins={[remarkBreaks]}
                skipHtml
                components={{ img: ({ alt }) => <span>{alt}</span> }}
              >
                {visible}
              </ReactMarkdown>
            ) : (
              <p>Aucune description pour le moment.</p>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        {proposal === null ? (
          <>
            <button
              type="button"
              className="button-primary"
              onClick={format}
              disabled={busy !== null || !draft.trim()}
            >
              <Icon
                icon={busy === "format" ? faSpinner : faWandMagicSparkles}
                spinPulse={busy === "format"}
                className="motion-reduce:!animate-none"
                aria-hidden="true"
              />
              {busy === "format" ? "Mise en forme en cours…" : "Format offre"}
            </button>
            {mode === "source" && (
              <button
                type="button"
                className="button-primary"
                onClick={() => save(draft)}
                disabled={busy !== null || draft === saved}
              >
                <Icon icon={busy === "save" ? faSpinner : faFloppyDisk} aria-hidden="true" />
                {busy === "save" ? "Enregistrement…" : "Enregistrer"}
              </button>
            )}
          </>
        ) : (
          <>
            <button
              type="button"
              className="button-primary"
              onClick={() => save(proposal)}
              disabled={busy !== null}
            >
              <Icon icon={busy === "save" ? faSpinner : faFloppyDisk} aria-hidden="true" />
              {busy ? "Enregistrement…" : "Accepter et enregistrer"}
            </button>
            <button
              type="button"
              className="button-secondary"
              onClick={() => setProposal(null)}
              disabled={busy !== null}
            >
              Refuser
            </button>
          </>
        )}
      </div>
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
