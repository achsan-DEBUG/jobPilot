const statusStyles: Record<string, string> = {
  "À analyser": "bg-amber-100 dark:bg-amber-950 text-amber-950 dark:text-amber-100",
  "À postuler": "bg-sky-100 dark:bg-sky-950 text-sky-950 dark:text-sky-100",
  "Candidature envoyée": "bg-indigo-100 dark:bg-indigo-950 text-indigo-950 dark:text-indigo-100",
  "Entretien": "bg-sky-100 dark:bg-sky-950 text-sky-950 dark:text-sky-100",
  "Offre reçue": "bg-green-100 dark:bg-green-950 text-green-950 dark:text-green-100",
  "Refus": "bg-red-100 dark:bg-red-950 text-red-950 dark:text-red-100",
  "Abandonnée": "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200",
  "Archivée": "bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`badge ${statusStyles[status] ?? statusStyles["Archivée"]}`}>{status}</span>
  );
}
