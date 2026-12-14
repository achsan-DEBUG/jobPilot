"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { readStoredAnalysis } from "@/lib/cv-suggestions";
import {
  Icon,
  faCopy,
  faFloppyDisk,
  faSpinner,
  faWandMagicSparkles,
  faXmark,
} from "../../fa-icons";
import { generateOfferCv, saveSuggestions } from "./actions";
import { useOfferDraft } from "./draft-guard";

export function SuggestionsPanel({
  id,
  analysis,
  hasMaster,
}: {
  id: number;
  analysis: string;
  hasMaster: boolean;
}) {
  const router = useRouter();
  const parsed = readStoredAnalysis(analysis);
  const [expected, setExpected] = useState(analysis);
  const [lastAnalysis, setLastAnalysis] = useState(analysis);
  const [allowReplacement, setAllowReplacement] = useState(false);
  const [saved, setSaved] = useState(() => parsed?.modificationsCV.map((item) => item.apres) ?? []);
  const [draft, setDraft] = useState(saved);
  const [busy, setBusy] = useState<"save" | "generate" | null>(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const dirty = draft.some((value, index) => value !== saved[index]);
  useOfferDraft("suggestions", dirty || busy !== null);

  useEffect(() => {
    const confirmRefresh = () => setAllowReplacement(true);
    window.addEventListener("jobpilot-confirm-analysis-refresh", confirmRefresh);
    return () => window.removeEventListener("jobpilot-confirm-analysis-refresh", confirmRefresh);
  }, []);

  if (analysis !== lastAnalysis) {
    setLastAnalysis(analysis);
    if (((!dirty && !busy) || allowReplacement) && parsed) {
      const values = parsed.modificationsCV.map((item) => item.apres);
      setExpected(analysis);
      setSaved(values);
      setDraft(values);
    }
    setAllowReplacement(false);
  }

  const current = readStoredAnalysis(expected);
  if (!current)
    return (
      <p role="alert" className="err">
        L’analyse enregistrée est invalide.
      </p>
    );

  async function save() {
    setBusy("save");
    setError("");
    setMessage("");
    try {
      const result = await saveSuggestions({ id, expected, suggestions: draft });
      if (result.error || !result.analysis) {
        setError(result.error ?? "Enregistrement impossible.");
        return;
      }
      setExpected(result.analysis);
      setSaved(draft);
      setMessage("Suggestions enregistrées.");
      router.refresh();
    } catch {
      setError("Enregistrement impossible. Réessayez sans fermer cette page.");
    } finally {
      setBusy(null);
    }
  }

  async function generate() {
    if (dirty || busy) return;
    setBusy("generate");
    setError("");
    setMessage("");
    try {
      const result = await generateOfferCv({ id, expected });
      if (result.error) {
        setError(result.error);
        return;
      }
      setMessage("CV généré et ajouté à cette offre. Vérifiez son contenu avant utilisation.");
      router.refresh();
    } catch {
      setError("Génération impossible. Vérifiez Ollama et réessayez.");
    } finally {
      setBusy(null);
    }
  }

  async function copy(value: string) {
    setError("");
    setMessage("");
    try {
      await navigator.clipboard.writeText(value);
      setMessage("Suggestion copiée.");
    } catch {
      setError("Copie impossible dans ce navigateur.");
    }
  }

  return (
    <div className="rounded-2xl border border-indigo-100 bg-indigo-50/70 p-5 dark:border-indigo-800 dark:bg-indigo-950">
      <h3 className="font-semibold text-indigo-950 dark:text-indigo-100">
        Pistes d’amélioration du CV
      </h3>
      {current.modificationsCV.length ? (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {current.modificationsCV.map((item, index) => (
            <article
              key={index}
              className="min-w-0 rounded-xl border border-indigo-100 bg-white p-4 dark:border-indigo-800 dark:bg-slate-900"
            >
              <label
                htmlFor={`suggestion-${index}`}
                className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300"
              >
                {index + 1}. {item.section}
              </label>
              {item.avant && (
                <p className="mt-3 text-sm text-slate-600 line-through dark:text-slate-300">
                  {item.avant}
                </p>
              )}
              <div className="relative mt-2">
                <textarea
                  id={`suggestion-${index}`}
                  value={draft[index] ?? ""}
                  onChange={(event) => {
                    const value = event.target.value;
                    setDraft((values) => values.map((old, i) => (i === index ? value : old)));
                  }}
                  rows={5}
                  maxLength={30000}
                  disabled={busy !== null}
                  className="resize-y pr-13"
                />
                <button
                  type="button"
                  className="absolute right-3 top-3 inline-flex size-7 items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 shadow-sm hover:border-indigo-400 hover:bg-indigo-50 disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200"
                  onClick={() => copy(draft[index] ?? "")}
                  disabled={!draft[index]}
                  aria-label={`Copier la suggestion ${index + 1} : ${item.section}`}
                  title="Copier la suggestion"
                >
                  <Icon icon={faCopy} aria-hidden="true" />
                </button>
              </div>
              <p className="mt-2 text-xs leading-5 text-slate-600 dark:text-slate-300">
                {item.raison}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
          Aucune modification de CV détaillée n’est disponible pour cette analyse.
        </p>
      )}
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          className="button-primary"
          onClick={save}
          disabled={!dirty || busy !== null}
        >
          <Icon icon={busy === "save" ? faSpinner : faFloppyDisk} aria-hidden="true" />
          {busy === "save" ? "Enregistrement…" : "Enregistrer"}
        </button>
        {dirty && (
          <button
            type="button"
            className="button-secondary"
            onClick={() => setDraft(saved)}
            disabled={busy !== null}
          >
            <Icon icon={faXmark} aria-hidden="true" />
            Annuler les modifications
          </button>
        )}
        <button
          type="button"
          className="button-secondary"
          onClick={generate}
          disabled={dirty || busy !== null || !hasMaster || !saved.some((value) => value.trim())}
        >
          <Icon
            icon={busy === "generate" ? faSpinner : faWandMagicSparkles}
            spinPulse={busy === "generate"}
            className="motion-reduce:!animate-none"
            aria-hidden="true"
          />
          {busy === "generate" ? "Génération en cours…" : "Générer un CV"}
        </button>
      </div>
      <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">
        {dirty
          ? "Enregistrez ou annulez vos modifications avant de générer un CV."
          : !hasMaster
            ? "Importez un CV maître pour générer un CV."
            : !saved.some((value) => value.trim())
              ? "Enregistrez au moins une suggestion non vide pour générer un CV."
              : "Le CV maître, les suggestions enregistrées et la description enregistrée sont envoyés à Ollama local. Vérifiez le CV généré."}
      </p>
      {message && (
        <p role="status" className="ok mt-3">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="err mt-3">
          {error}
        </p>
      )}
    </div>
  );
}
