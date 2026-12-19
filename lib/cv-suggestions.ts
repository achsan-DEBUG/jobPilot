import { z } from "zod";
import { Analysis } from "@/lib/analysis";

const StoredAnalysis = Analysis.loose().extend({
  modificationsCV: z.array(Analysis.shape.modificationsCV.element.loose()),
});

export function readStoredAnalysis(value: string) {
  try {
    return StoredAnalysis.safeParse(JSON.parse(value)).data;
  } catch {
    return undefined;
  }
}

export function updateSuggestions(value: string, suggestions: string[]) {
  const analysis = readStoredAnalysis(value);
  if (!analysis || analysis.modificationsCV.length !== suggestions.length) return undefined;
  return JSON.stringify({
    ...analysis,
    modificationsCV: analysis.modificationsCV.map((item, index) => ({
      ...item,
      apres: suggestions[index],
    })),
  });
}
