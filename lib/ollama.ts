import "server-only";
import { z } from "zod";
import { Analysis } from "@/lib/analysis";
import { logger } from "@/lib/logger";

const ollamaBaseUrl = "http://localhost:11434";
const LLM_TIMEOUTE_MS = 200000;
export const localAiModel = process.env.OLLAMA_MODEL || "qwen3.5:9b";

export async function analyseLocalAi(
  offer: string,
  profile: string,
): Promise<z.infer<typeof Analysis>> {
  const prompt = `Tu es un recruteur senior. Compare l'offre au CV (LaTeX) de façon honnête et concise, en français.

Règles :
- N'invente aucune expérience, compétence, diplôme ou résultat. Une absence dans le CV ne prouve pas une incompétence.
- score (0-100) : évalue l'adéquation globale entre l'offre et le profil.
- modificationsCV : propose au moins 4 changements prioritaires, uniquement des reformulations, mises en avant ou réorganisations de faits déjà présents dans le CV. "avant" cite le CV (vide si ajout d'une rubrique), "apres" propose le texte. Rédige les dans la langue du CV.
- scoreApres : nouveau score si ces seuls changements sont appliqués. Il ne comble aucune compétence manquante.

Réponds en Français uniquement avec ce JSON :
{"resume":["3 à 5 points courts sur l'offre"],"experience":"expérience demandée, 6 mots maximum, ou Non précisée","seniorite":"4 mots maximum","score":0,"justification":"2 phrases maximum","modificationsCV":[{"section":"","avant":"","apres":"","raison":"1 phrase"}],"scoreApres":0,"pointsForts":["4 maximum, 1 phrase chacun"],"lacunes":["4 maximum, 1 phrase chacune"],"incertitudes":["3 maximum"]}

<offre>
${offer}
</offre>

<profil>
${profile}
</profil>`;

  logger.info(`🤖 Analyse Local AI avec modèle : ${localAiModel}...`);

  // Timeout court pour modèles locaux - ils varient en performance
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), LLM_TIMEOUTE_MS);

  try {
    const r = await fetch(`${ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: localAiModel,
        messages: [{ role: "user", content: prompt }],
        stream: false,
        options: {
          temperature: 0.1, // Très déterministe pour le JSON pur
          top_p: 0.85, // Focus sur les réponses probables
        },
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!r.ok) {
      const errorText = await r.text();
      logger.error("❌ Erreur HTTP Ollama:", errorText);
      throw new Error(`Ollama indisponible (erreur ${r.status})`);
    }

    const data = z
      .object({
        model: z.string().min(1).optional(),
        message: z.object({ content: z.string() }),
      })
      .parse(await r.json());
    const model = data.model ?? localAiModel;

    // Nettoyer - retirer markdown si présent
    let jsonStr = data.message.content;
    jsonStr = jsonStr.replace(/```json\s*/gi, "").replace(/```/gi, "");

    logger.trace("✅ Réponse brute reçue (150 premiers chars) :", jsonStr.substring(0, 150));

    try {
      // Parser le JSON
      const result = JSON.parse(jsonStr);

      // Validation Zod stricte
      const parsed = Analysis.omit({ model: true }).parse(result);
      logger.info("✅ Analyse réussie avec score:", parsed.score);
      return { ...parsed, model };
    } catch (parseError) {
      logger.warn("❌ Erreur parsing JSON :", parseError);
      logger.trace("Raw response:", jsonStr.substring(0, 250));

      // Tenter d'extraire juste le score si c'est la seule chose parsable
      try {
        const scoreMatch = jsonStr.match(/"score":\s*(\d+)/);
        if (scoreMatch && scoreMatch[1]) {
          logger.warn("🎯 Score extrait:", scoreMatch[1]);
          return Analysis.parse({
            model,
            score: parseInt(scoreMatch[1], 10),
            resume: ["Analyse Local AI"],
            experience: "Non précisée",
            seniorite: "Non précisée",
            justification: "Score extrait directement de la réponse",
            modificationsCV: [],
            scoreApres: parseInt(scoreMatch[1], 10),
            pointsForts: ["Compétences pertinentes"],
            lacunes: ["Détails incomplets"],
            incertitudes: [],
          });
        }
      } catch (e) {
        logger.warn("Échec extraction score", e);
      }

      // Fallback basique mais valide
      const fallback = Analysis.parse({
        model,
        score: 65,
        resume: ["Analyse Local AI"],
        experience: "Non précisée",
        seniorite: "Non précisée",
        justification: "Score par défaut en cas d'erreur de parsing",
        modificationsCV: [],
        scoreApres: 65,
        pointsForts: ["Compétences pertinentes"],
        lacunes: ["Certains détails à vérifier"],
        incertitudes: [],
      });

      logger.warn("⚠️ Fallback utilisé avec score:", fallback.score);
      return fallback;
    }
  } catch (error) {
    clearTimeout(timeoutId);

    if (error instanceof Error && error.name === "AbortError") {
      logger.error(`⏱️ Timeout après ${LLM_TIMEOUTE_MS / 1000}s`);
      throw new Error(
        `Timeout après ${LLM_TIMEOUTE_MS / 1000}s - Ollama est lent ou le modèle n'est pas chargé. Vérifiez 'ollama list' et que ${localAiModel} est installé.`,
        { cause: error },
      );
    }

    // Autres erreurs (réseau, format, etc.)
    logger.error("❌ Erreur Local AI :", error);
    throw error;
  }
}

export default { analyseLocalAi };
