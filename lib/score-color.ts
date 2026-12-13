import type { CSSProperties } from "react";

export function scoreColor(score: number): CSSProperties | undefined {
  if (!Number.isInteger(score) || score < 0 || score > 100) return undefined;
  const style: CSSProperties & { "--score-position": string } = {
    "--score-position": `${score}%`,
  };
  return style;
}
