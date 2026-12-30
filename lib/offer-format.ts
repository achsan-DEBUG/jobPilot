import { unified } from "unified";
import remarkParse from "remark-parse";
import { z } from "zod";

export const DESCRIPTION_LIMIT = 30000;

const classification = z.discriminatedUnion("kind", [
  z
    .object({
      id: z.number().int().nonnegative(),
      kind: z.literal("heading"),
      level: z.number().int().min(1).max(6),
    })
    .strict(),
  z
    .object({
      id: z.number().int().nonnegative(),
      kind: z.enum(["paragraph", "bullet", "numbered"]),
    })
    .strict(),
]);
const classifications = z.array(classification);

interface Node {
  type: string;
  value?: string;
  url?: string;
  title?: string | null;
  children?: Node[];
}

function signature(source: string): string {
  const tree = unified().use(remarkParse).parse(source);
  const parts: { type: string; value: string }[] = [];
  let text = "";

  function flush() {
    if (text) parts.push({ type: "text", value: text });
    text = "";
  }

  function visit(node: Node) {
    switch (node.type) {
      case "root":
      case "paragraph":
      case "heading":
      case "list":
      case "listItem":
        node.children?.forEach(visit);
        break;
      case "text":
        text += (node.value ?? "").replace(/\s/g, "");
        break;
      case "break":
        break;
      case "emphasis":
      case "strong":
      case "link":
        flush();
        parts.push({
          type: node.type,
          value: JSON.stringify([node.url ?? "", node.title ?? null]),
        });
        node.children?.forEach(visit);
        flush();
        parts.push({ type: `end-${node.type}`, value: "" });
        break;
      case "inlineCode":
        flush();
        parts.push({ type: "code", value: node.value ?? "" });
        break;
      default:
        throw new Error(
          "Cette description contient une mise en forme complexe. Modifiez-la manuellement.",
        );
    }
  }
  visit(tree);
  flush();
  return JSON.stringify(parts);
}

export function prepareOfferLines(source: string) {
  if (!source.trim() || source.length > DESCRIPTION_LIMIT) {
    throw new Error("La description doit contenir entre 1 et 30 000 caractères.");
  }
  const normalized = source
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/^[\t ]+/, ""))
    .join("\n");
  signature(normalized);
  const lines: { id: number; text: string; breakBefore: boolean }[] = [];
  let blank = false;
  for (const raw of normalized.split("\n")) {
    if (!raw.trim()) {
      blank = true;
      continue;
    }
    const text = raw.trim().replace(/^(?:#{1,6}\s+|[-+*]\s+|\d{1,9}[.)]\s+)/, "");
    if (!text) throw new Error("Une ligne ne peut pas être mise en forme en toute sécurité.");
    lines.push({ id: lines.length, text, breakBefore: blank });
    blank = false;
  }
  return lines;
}

export function formatOfferFromClassification(source: string, value: unknown): string {
  const lines = prepareOfferLines(source);
  const choices = classifications.parse(value);
  if (choices.length !== lines.length || choices.some((choice, i) => choice.id !== i)) {
    throw new Error("La réponse du modèle ne conserve pas toutes les lignes dans leur ordre.");
  }
  let result = "";
  let previous = "";
  for (const [index, line] of lines.entries()) {
    const choice = choices[index];
    const kind = choice.kind;
    const separator =
      index === 0
        ? ""
        : !line.breakBefore && kind === previous && kind !== "heading"
          ? "\n"
          : "\n\n";
    const prefix =
      choice.kind === "heading"
        ? `${"#".repeat(choice.level)} `
        : kind === "bullet"
          ? "- "
          : kind === "numbered"
            ? "1. "
            : "";
    result += `${separator}${prefix}${line.text}`;
    previous = kind;
  }
  if (result.length > DESCRIPTION_LIMIT || signature(source) !== signature(result)) {
    throw new Error("La mise en forme ne préserve pas le texte ou dépasse 30 000 caractères.");
  }
  return result;
}
