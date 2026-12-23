import { createHash } from "node:crypto";

export function sourceHash(source: string): string {
  return createHash("sha256").update(source, "utf8").digest("hex");
}

export function renderKey(source: string, fingerprint: string): string {
  return sourceHash(JSON.stringify([sourceHash(source), fingerprint, "pdflatex-latexmk-v2"]));
}
