"use client";

import { useEffect, useState } from "react";
import type { DiffLine, DiffRow } from "@/lib/cv-diff";
import { Icon, faArrowRight, faCodeCompare, faFileLines } from "../../fa-icons";
import { ViewModeToggle } from "../../view-mode-toggle";

type Mode = "inline" | "side-by-side";
const storageKey = "jobpilot-cv-diff-mode";
const scrollClassName =
  "max-h-[34rem] overflow-auto rounded-xl border border-slate-200 bg-slate-50 p-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:focus-visible:outline-indigo-400";

function Line({ value }: { value?: DiffLine }) {
  const [mark, line] = value ?? [" ", ""];
  return (
    <div
      className={`min-w-0 whitespace-pre-wrap break-all px-2 py-0.5 font-mono text-xs leading-5 ${mark === "+" ? "bg-green-100 text-green-900 dark:bg-green-950 dark:text-green-100" : mark === "-" ? "bg-red-100 text-red-900 dark:bg-red-950 dark:text-red-100" : "text-slate-600 dark:text-slate-300"}`}
    >
      <span className="mr-2 inline-block w-3 select-none font-bold">{mark}</span>
      {line || " "}
    </div>
  );
}

export function ComparisonView({
  referenceName,
  currentName,
  lines,
  rows,
}: {
  referenceName: string;
  currentName: string;
  lines: DiffLine[];
  rows: DiffRow[];
}) {
  const [mode, setMode] = useState<Mode>("side-by-side");
  const [storageError, setStorageError] = useState("");

  useEffect(() => {
    let saved: string | null;
    try {
      saved = localStorage.getItem(storageKey);
    } catch {
      setStorageError("Ce navigateur ne permet pas de mémoriser le mode de comparaison.");
      return;
    }
    if (saved === "inline" || saved === "side-by-side") {
      setMode(saved);
    } else if (saved !== null) {
      setStorageError("Le mode mémorisé est invalide. Choisissez à nouveau un affichage.");
    }
  }, []);

  function chooseMode(next: Mode) {
    setMode(next);
    try {
      localStorage.setItem(storageKey, next);
      setStorageError("");
    } catch {
      setStorageError("Ce mode de comparaison ne pourra pas être mémorisé par ce navigateur.");
    }
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <p className="flex min-w-0 flex-wrap items-center gap-2 break-words text-sm text-slate-600 dark:text-slate-300">
          {referenceName}
          <Icon icon={faArrowRight} aria-hidden="true" />
          <span className="sr-only">vers</span>
          {currentName}
        </p>
        <ViewModeToggle
          className="hidden sm:inline-flex"
          legend="Affichage des différences"
          value={mode}
          onChange={chooseMode}
          options={[
            { value: "inline", label: "Différences en ligne", icon: faFileLines },
            { value: "side-by-side", label: "Différences côte à côte", icon: faCodeCompare },
          ]}
        />
        <div className="flex gap-3 text-xs font-medium">
          <span className="text-green-800 dark:text-green-200">+ Ajouté</span>
          <span className="text-red-700 dark:text-red-300">− Supprimé</span>
        </div>
      </div>
      {storageError && (
        <p role="status" className="err mb-3">
          {storageError}
        </p>
      )}
      <div className={mode === "inline" ? "" : "sm:hidden"}>
        <div
          role="region"
          aria-label="Différences en ligne"
          tabIndex={0}
          className={scrollClassName}
        >
          {lines.map((line, i) => (
            <Line key={i} value={line} />
          ))}
        </div>
      </div>
      {mode === "side-by-side" && (
        <div
          role="region"
          aria-label="Différences côte à côte"
          tabIndex={0}
          className={`hidden sm:block ${scrollClassName}`}
        >
          <div className="relative grid grid-cols-2 gap-x-2 before:pointer-events-none before:absolute before:inset-y-0 before:left-1/2 before:w-px before:bg-slate-200 dark:before:bg-slate-700">
            <div className="min-w-0 break-words px-2 pb-2 text-sm font-semibold">
              {referenceName}
            </div>
            <div className="min-w-0 break-words px-2 pb-2 text-sm font-semibold">{currentName}</div>
            {rows.map((row, i) => (
              <div key={i} className="col-span-2 grid grid-cols-2 gap-x-2">
                <Line value={row.left} />
                <Line value={row.right} />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
