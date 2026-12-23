"use client";

import { useId } from "react";
import { Icon, type IconDefinition } from "./fa-icons";

export function ViewModeToggle<T extends string>({
  legend,
  options,
  value,
  onChange,
  className = "inline-flex",
}: {
  legend: string;
  options: readonly { value: T; label: string; icon: IconDefinition }[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
}) {
  const name = useId();
  return (
    <fieldset className={`rounded-lg bg-slate-100 p-1 dark:bg-slate-800 ${className}`}>
      <legend className="sr-only">{legend}</legend>
      {options.map((option) => (
        <label key={option.value} title={option.label} className="cursor-pointer">
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="peer sr-only"
          />
          <span className="flex size-9 items-center justify-center rounded-md text-sm text-slate-700 hover:bg-slate-200 peer-checked:bg-white peer-checked:text-indigo-700 peer-checked:shadow-sm peer-checked:ring-1 peer-checked:ring-slate-300 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-indigo-600 dark:text-slate-200 dark:hover:bg-slate-700 dark:peer-checked:bg-slate-700 dark:peer-checked:text-indigo-200 dark:peer-checked:ring-slate-500 dark:peer-focus-visible:outline-indigo-400">
            <Icon icon={option.icon} aria-hidden="true" />
          </span>
          <span className="sr-only">{option.label}</span>
        </label>
      ))}
    </fieldset>
  );
}
