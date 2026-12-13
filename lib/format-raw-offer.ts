import { formatOfferFromClassification, prepareOfferLines } from "@/lib/offer-format";

export function formatRawOfferFromClassification(source: string, value: unknown): string {
  const originalLines = prepareOfferLines(source).map(({ text }) => text);
  const normalized = source
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/^[\t ]+/, ""))
    .join("\n");
  const normalizedLines = prepareOfferLines(normalized).map(({ text }) => text);
  if (JSON.stringify(originalLines) !== JSON.stringify(normalizedLines)) {
    throw new Error("La normalisation des espaces a modifié le texte de l’offre.");
  }
  const result = formatOfferFromClassification(normalized, value);
  const resultLines = prepareOfferLines(result).map(({ text }) => text);
  if (JSON.stringify(originalLines) !== JSON.stringify(resultLines)) {
    throw new Error("La mise en forme a modifié le texte de l’offre.");
  }
  return result;
}
