import "server-only";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { LlmError } from "@/lib/llm-client";
import type { LlmChatRequest, LlmChatResponse, LlmClient } from "@/lib/llm-client";

const ollamaBaseUrl = "http://localhost:11434";
const timeoutMs = 200000;
export const ollamaModel = process.env.OLLAMA_MODEL || "qwen3.5:9b";

export class OllamaError extends LlmError {
  override name = "OllamaError";
}

export async function chatWithOllama({
  prompt,
  format,
  model,
}: LlmChatRequest): Promise<LlmChatResponse> {
  const requestedModel = model?.trim() || ollamaModel;
  logger.trace("Envoi d’une requête au service Ollama.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${ollamaBaseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: requestedModel,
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
        logger.warn("Ollama a refusé la requête : fenêtre de contexte dépassée.");
        throw new OllamaError(
          "Les données dépassent la fenêtre de contexte d’Ollama. Réduisez la description ou les suggestions avant de réessayer.",
        );
      }
      if (response.status === 429) logger.warn("Ollama a limité la requête (HTTP 429).");
      else logger.error("Ollama a répondu avec le statut HTTP %d.", response.status);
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
      logger.warn("Ollama a renvoyé une réponse incomplète.");
      throw new OllamaError(
        "La réponse d’Ollama est incomplète. Réduisez les données puis réessayez.",
      );
    }
    return { content: data.message.content, model: data.model ?? requestedModel };
  } catch (error) {
    if (error instanceof OllamaError) throw error;
    if (controller.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
      logger.warn("L’appel à Ollama a dépassé le délai maximal.");
      throw new OllamaError("Le délai de réponse d’Ollama est dépassé (200 secondes).", {
        cause: error,
      });
    }
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      logger.error("La réponse d’Ollama n’a pas le format attendu.");
      throw new OllamaError("La réponse d’Ollama est invalide. Réessayez.", { cause: error });
    }
    logger.warn("Impossible de joindre le service Ollama.");
    throw new OllamaError("Impossible de joindre Ollama. Vérifiez qu’il est démarré.", {
      cause: error,
    });
  } finally {
    clearTimeout(timeout);
  }
}

/** Ollama adapter implementing the shared language-model client contract. */
export const ollamaClient: LlmClient = {
  chat: chatWithOllama,
  modelForFlow: () => ollamaModel,
};
