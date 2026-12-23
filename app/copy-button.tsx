"use client";

import { Icon, faCopy } from "./fa-icons";

export function CopyButton({
  label,
  title = label,
  disabled,
  copy,
  onStart,
  onSuccess,
  onError,
}: {
  label: string;
  title?: string;
  disabled?: boolean;
  copy: () => Promise<void>;
  onStart: () => void;
  onSuccess: () => void;
  onError: (error: unknown) => void;
}) {
  async function handleCopy() {
    onStart();
    try {
      await copy();
      onSuccess();
    } catch (error) {
      onError(error);
    }
  }

  return (
    <button
      type="button"
      className="absolute right-5 top-3 z-10 inline-flex size-7 cursor-pointer items-center justify-center rounded-md border border-slate-300 bg-white text-slate-700 shadow-sm transition-colors hover:border-indigo-400 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
      onClick={handleCopy}
      disabled={disabled}
      aria-label={label}
      title={title}
    >
      <Icon icon={faCopy} aria-hidden="true" />
    </button>
  );
}
