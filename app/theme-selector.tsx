"use client";

import { useId, useLayoutEffect, useSyncExternalStore } from "react";
import { Icon, faDesktop, faMoon, faSun } from "./fa-icons";

type Theme = "auto" | "light" | "dark";

const storageKey = "jobpilot-theme";
const themeEvent = "jobpilot-theme-change";
const choices: { value: Theme; label: string; icon: typeof faSun }[] = [
  { value: "light", label: "Clair", icon: faSun },
  { value: "auto", label: "Automatique", icon: faDesktop },
  { value: "dark", label: "Sombre", icon: faMoon },
];

function subscribe(callback: () => void) {
  window.addEventListener(themeEvent, callback);
  return () => window.removeEventListener(themeEvent, callback);
}

function getSnapshot() {
  const { themeChoice, themeStorageError } = document.documentElement.dataset;
  return `${themeChoice ?? "auto"}:${themeStorageError === "true"}`;
}

function applyTheme(theme: Theme) {
  const root = document.documentElement;
  root.dataset.themeChoice = theme;
  if (theme === "auto") delete root.dataset.theme;
  else root.dataset.theme = theme;
}

function setTheme(theme: Theme) {
  const root = document.documentElement;
  applyTheme(theme);
  try {
    localStorage.setItem(storageKey, theme);
    delete root.dataset.themeStorageError;
  } catch {
    root.dataset.themeStorageError = "true";
  }
  window.dispatchEvent(new Event(themeEvent));
}

export function ThemeSelector() {
  const name = useId();
  const snapshot = useSyncExternalStore(subscribe, getSnapshot, () => "auto:false");
  const [theme, storageError] = snapshot.split(":");

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (root.dataset.themeChoice) return;

    let restored: Theme = "auto";
    try {
      const saved = localStorage.getItem(storageKey);
      if (saved === "auto" || saved === "light" || saved === "dark") restored = saved;
    } catch {
      root.dataset.themeStorageError = "true";
    }
    applyTheme(restored);
    window.dispatchEvent(new Event(themeEvent));
  }, []);

  return (
    <div className="flex shrink-0 flex-col items-end lg:items-start">
      <fieldset className="relative inline-flex rounded-full bg-slate-100 p-1 dark:bg-slate-800">
        <legend className="sr-only">Apparence</legend>
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute left-1 top-1 size-9 rounded-full bg-indigo-700 transition-transform motion-reduce:transition-none lg:size-7 dark:bg-indigo-400 ${
            theme === "light"
              ? "translate-x-0"
              : theme === "dark"
                ? "translate-x-[200%]"
                : "translate-x-full"
          }`}
        />
        {choices.map(({ value, label, icon }) => (
          <label key={value} title={label} className="relative cursor-pointer">
            <input
              type="radio"
              name={name}
              value={value}
              checked={theme === value}
              onChange={() => setTheme(value)}
              className="peer sr-only"
            />
            <span className="flex size-9 items-center justify-center rounded-full text-sm text-slate-700 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-600 lg:size-7 dark:text-slate-200 dark:peer-checked:text-slate-950 dark:peer-focus-visible:outline-indigo-400">
              <Icon icon={icon} aria-hidden="true" />
            </span>
            <span className="sr-only">{label}</span>
          </label>
        ))}
      </fieldset>
      {storageError === "true" && (
        <p role="status" className="mt-2 max-w-36 text-xs text-red-700 dark:text-red-300">
          Ce choix ne pourra pas être mémorisé par ce navigateur.
        </p>
      )}
    </div>
  );
}
