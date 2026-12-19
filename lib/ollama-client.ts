import "server-only";
import { z } from "zod";

const ollamaBaseUrl = "http://localhost:11434";
const timeoutMs = 200000;
export const localAiModel = process.env.OLLAMA_MODEL || "qwen3.5:9b";

interface OllamaRequest {
  prompt: string;
  format?: "json";
}

interface OllamaReply {
  content: string;
  model: string;
}

export class OllamaError extends Error {
  override name = "OllamaError";
}

export async function chatWithOllama({ prompt, format }: OllamaRequest): Promise<OllamaReply> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: localAiModel,
        stream: false,
        format,
        options: { temperature: 0.1, top_p: 0.85, num_ctx: 16384 },
        messages: [{ role: "user", content: prompt }],
      }),
      signal: controller.signal,
    });
    if (!response.ok) {
      const body = await response.text();
      if (response.status === 400 && /exceeds the available context size/i.test(body)) {
        throw new OllamaError(
          "Les données dépassent la fenêtre de contexte d’Ollama. Réduisez la description ou les suggestions avant de réessayer.",
        );
      }
      throw new OllamaError(`Ollama indisponible (erreur ${response.status}).`);
    }

    const data = z
      .object({
        model: z.string().trim().min(1).optional(),
        done: z.boolean().optional(),
        done_reason: z.string().optional(),
        message: z.object({ content: z.string().trim().min(1) }),
      })
      .parse(await response.json());
    if (data.done === false || data.done_reason === "length") {
      throw new OllamaError(
        "La réponse d’Ollama est incomplète. Réduisez les données puis réessayez.",
      );
    }
    return { content: data.message.content, model: data.model ?? localAiModel };
  } catch (error) {
    if (error instanceof OllamaError) throw error;
    if (controller.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
      throw new OllamaError("Le délai de réponse d’Ollama est dépassé (200 secondes).", {
        cause: error,
      });
    }
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      throw new OllamaError("La réponse d’Ollama est invalide. Réessayez.", { cause: error });
    }
    throw new OllamaError("Impossible de joindre Ollama. Vérifiez qu’il est démarré.", {
      cause: error,
    });
  } finally {
    clearTimeout(timeout);
  }
}
