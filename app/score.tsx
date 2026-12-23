import { scoreColor } from "@/lib/score-color";

export function ScoreBadge({ score }: { score: number }) {
  const style = scoreColor(score);
  return (
    <span
      className="score score-surface"
      data-score-valid={style ? "true" : undefined}
      style={style}
      aria-label={`Score de compatibilité : ${score} sur 100`}
    >
      {score}/100
    </span>
  );
}

export function ScorePanel({ label, score }: { label: string; score: number }) {
  const style = scoreColor(score);
  return (
    <div
      className="score-surface rounded-xl p-5"
      data-score-valid={style ? "true" : undefined}
      style={style}
    >
      <p className="text-sm font-medium">{label}</p>
      <p className="mt-2 text-4xl font-bold tracking-tight">
        {score}
        <span className="ml-1 text-base font-semibold">/100</span>
      </p>
    </div>
  );
}
