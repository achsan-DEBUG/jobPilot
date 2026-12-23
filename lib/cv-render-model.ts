import { z } from "zod";

export const CV_SOURCE_LIMIT = 500_000;
export const PDF_LIMIT = 16 * 1024 * 1024;
export const RENDER_TIMEOUT_SECONDS = 90;
export const renderStates = ["pending", "rendering", "ready", "failed"] as const;
export type RenderState = (typeof renderStates)[number];

const transitions: Record<RenderState, readonly RenderState[]> = {
  pending: ["rendering", "failed"],
  rendering: ["ready", "failed"],
  ready: [],
  failed: ["pending"],
};

export function canTransition(from: RenderState, to: RenderState): boolean {
  return transitions[from].includes(to);
}

export const renderStatusSchema = z.object({
  state: z.enum(["missing", ...renderStates, "stale", "unavailable"]),
  generatedAt: z.string().nullable(),
  error: z.string().nullable(),
  hasPdf: z.boolean(),
});
export type RenderStatus = z.infer<typeof renderStatusSchema>;

export class CvRenderError extends Error {
  readonly category: "unavailable" | "invalid" | "compile" | "timeout" | "limit" | "interrupted";
  constructor(category: CvRenderError["category"]) {
    const messages = {
      unavailable: "Le moteur PDF est indisponible. Vérifiez la préparation MiKTeX du serveur.",
      invalid: "Le CV doit être un fichier LaTeX autonome non vide de 500 Ko maximum.",
      compile: "La compilation a échoué. Vérifiez le LaTeX et les dépendances MiKTeX du serveur.",
      timeout: "La compilation a dépassé le délai autorisé.",
      limit: "La compilation a dépassé les limites de mémoire ou de taille autorisées.",
      interrupted: "La génération a été interrompue. Vous pouvez la relancer.",
    };
    super(messages[category]);
    this.category = category;
    this.name = "CvRenderError";
  }
}

export function validateSource(source: string): void {
  if (!source.trim() || Buffer.byteLength(source, "utf8") > CV_SOURCE_LIMIT) {
    throw new CvRenderError("invalid");
  }
}

export function validatePdf(bytes: Uint8Array): void {
  const head = Buffer.from(bytes.subarray(0, 5)).toString("ascii");
  const tail = Buffer.from(bytes.subarray(Math.max(0, bytes.length - 1024))).toString("ascii");
  if (bytes.length > PDF_LIMIT) throw new CvRenderError("limit");
  if (head !== "%PDF-" || !tail.includes("%%EOF")) throw new CvRenderError("compile");
}
