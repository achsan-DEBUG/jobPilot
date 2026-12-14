"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { Icon, faChevronDown } from "./fa-icons";

type Panel =
  | "offer-description"
  | "offer-analysis"
  | "offer-notes"
  | "offer-cvs"
  | "cv-comparison"
  | "cv-diff";

export function PersistentDisclosure({
  panel,
  summary,
  children,
  defaultOpen = false,
  forceOpen = false,
  id,
}: {
  panel: Panel;
  summary: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
  forceOpen?: boolean;
  id?: string;
}) {
  const details = useRef<HTMLDetailsElement>(null);
  const [storageError, setStorageError] = useState<string | null>(null);
  const storageKey = `jobpilot-panel-${panel}`;

  useEffect(() => {
    let saved: string | null;
    try {
      saved = localStorage.getItem(storageKey);
    } catch {
      setStorageError("Ce navigateur ne permet pas de mémoriser l’ouverture de ce panneau.");
      return;
    }
    if (saved !== null && saved !== "true" && saved !== "false") {
      setStorageError(
        "Le choix mémorisé pour ce panneau est invalide. Ouvrez-le ou fermez-le à nouveau.",
      );
      return;
    }
    if (details.current) {
      details.current.open = forceOpen || (saved === null ? defaultOpen : saved === "true");
    }
  }, [storageKey, defaultOpen, forceOpen]);

  function rememberToggle() {
    if (!details.current) return;
    // Native restoration also emits toggle events; only summary activation saves a choice.
    const nextOpen = !details.current.open;
    try {
      localStorage.setItem(storageKey, String(nextOpen));
      setStorageError(null);
    } catch {
      setStorageError("Ce choix ne pourra pas être mémorisé par ce navigateur.");
    }
  }

  return (
    <div>
      <details ref={details} id={id} className="card group" open={forceOpen || defaultOpen}>
        <summary className="disclosure-summary" onClick={rememberToggle}>
          <div className="min-w-0 flex-1">{summary}</div>
          <Icon
            icon={faChevronDown}
            aria-hidden="true"
            className="shrink-0 text-indigo-700 dark:text-indigo-300 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          />
        </summary>
        <div className="mt-4">{children}</div>
      </details>
      {storageError && (
        <p role="status" className="mt-3 text-sm text-red-700 dark:text-red-300">
          {storageError}
        </p>
      )}
    </div>
  );
}
