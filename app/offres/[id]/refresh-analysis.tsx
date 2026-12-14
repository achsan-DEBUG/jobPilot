"use client";

import { runAnalysis } from "../../actions";
import { SubmitButton } from "../../submit-button";
import { faRotate } from "../../fa-icons";

export function RefreshAnalysis({ id, disabled }: { id: number; disabled: boolean }) {
  return (
    <form
      action={runAnalysis}
      onSubmit={(event) => {
        if (!confirm("Actualiser l’analyse remplacera les suggestions enregistrées. Continuer ?")) {
          event.preventDefault();
        } else {
          window.dispatchEvent(new Event("jobpilot-confirm-analysis-refresh"));
        }
      }}
      className="border-t border-slate-100 pt-5 dark:border-slate-700"
    >
      <input type="hidden" name="id" value={id} />
      <SubmitButton icon={faRotate} pendingText="Mise à jour de l’analyse…" disabled={disabled}>
        Actualiser l’analyse
      </SubmitButton>
      {disabled && (
        <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
          Une description et un CV maître sont nécessaires pour actualiser.
        </p>
      )}
    </form>
  );
}
