const statusStyles: Record<string, string> = {
  "À analyser": "bg-amber-100 text-amber-950 ring-amber-300",
  "À postuler": "bg-sky-100 text-sky-950 ring-sky-300",
  "Candidature envoyée": "bg-indigo-100 text-indigo-950 ring-indigo-300",
  "Entretien": "bg-violet-100 text-violet-950 ring-violet-300",
  "Offre reçue": "bg-emerald-100 text-emerald-950 ring-emerald-300",
  "Refus": "bg-rose-100 text-rose-950 ring-rose-300",
  "Abandonnée": "bg-slate-100 text-slate-800 ring-slate-300",
  "Archivée": "bg-slate-100 text-slate-800 ring-slate-300",
};

export function StatusBadge({ status }: { status: string }) {
  return (
    <span className={`badge ${statusStyles[status] ?? statusStyles["Archivée"]}`}>{status}</span>
  );
}
