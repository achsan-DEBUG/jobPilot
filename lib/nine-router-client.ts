import "server-only";
import { z } from "zod";
import { logger } from "@/lib/logger";
import { LlmError } from "@/lib/llm-client";
import type { LlmChatRequest, LlmChatResponse, LlmClient, LlmFlow } from "@/lib/llm-client";

/** Local 9Router Docker API base URL used when no override is provided. */
const defaultBaseUrl = "http://localhost:20128/v1";

/** Maximum time for a completion request, including response-body parsing. */
const timeoutMs = 200000;

/** Maps application workflows to their optional 9Router model overrides. */
const flowModelVariables: Record<LlmFlow, string> = {
  analysis: "NINE_ROUTER_ANALYSIS_MODEL",
  format: "NINE_ROUTER_FORMAT_MODEL",
  cv: "NINE_ROUTER_CV_MODEL",
};

/** Validates the non-streaming OpenAI-compatible completion response. */
const CompletionReply = z.object({
  model: z.string().trim().min(1).optional(),
  choices: z
    .array(
      z.object({
        finish_reason: z.string().nullable().optional(),
        message: z.object({ content: z.string().trim().min(1) }),
      }),
    )
    .min(1),
});

/** Returns the configured 9Router API base URL, defaulting to its local Docker port. */
export function getNineRouterBaseUrl(): string {
  return (process.env.NINE_ROUTER_BASE_URL?.trim() || defaultBaseUrl).replace(/\/+$/, "");
}

/** Resolves a flow-specific 9Router model override or the shared default. */
export function getNineRouterModel(flow?: LlmFlow): string | undefined {
  return (
    (flow && process.env[flowModelVariables[flow]]?.trim()) ||
    process.env.NINE_ROUTER_MODEL?.trim() ||
    undefined
  );
}

/** Sends one non-streaming chat completion request to 9Router. */
export async function chatWithNineRouter(request: LlmChatRequest): Promise<LlmChatResponse> {
  const model = request.model?.trim() || getNineRouterModel(request.flow);
  if (!model) {
    throw new LlmError(
      "Aucun modèle 9Router n’est configuré. Définissez NINE_ROUTER_MODEL dans .env.local.",
    );
  }

  const baseUrl = getNineRouterBaseUrl();
  let endpoint: URL;
  try {
    endpoint = new URL(`${baseUrl}/chat/completions`);
    if (!["http:", "https:"].includes(endpoint.protocol)) throw new TypeError();
  } catch (error) {
    throw new LlmError("L’URL de l’API 9Router est invalide. Vérifiez NINE_ROUTER_BASE_URL.", {
      cause: error,
    });
  }

  logger.trace("Envoi d’une requête au service 9Router.");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const apiKey = process.env.NINE_ROUTER_API_KEY?.trim();
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model,
        stream: false,
        temperature: 0.1,
        top_p: 0.85,
        ...(request.format === "json" ? { response_format: { type: "json_object" } } : {}),
        messages: [{ role: "user", content: request.prompt }],
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      const body = await response.text();
      if (
        response.status === 400 &&
        /context(?:_length| window| size)|maximum context|too many tokens/i.test(body)
      ) {
        logger.warn("9Router a refusé la requête : fenêtre de contexte dépassée.");
        throw new LlmError(
          "Les données dépassent la fenêtre de contexte du modèle. Réduisez la description ou les suggestions avant de réessayer.",
        );
      }
      if (response.status === 429) logger.warn("9Router a limité la requête (HTTP 429).");
      else logger.error("9Router a répondu avec le statut HTTP %d.", response.status);
      throw new LlmError(`9Router indisponible (erreur ${response.status}).`);
    }

    const data = CompletionReply.parse(await response.json());
    const choice = data.choices[0];
    if (!choice) throw new LlmError("9Router n’a renvoyé aucun choix de réponse.");
    if (choice.finish_reason === "length") {
      logger.warn("9Router a renvoyé une réponse incomplète.");
      throw new LlmError(
        "La réponse du modèle est incomplète. Réduisez les données puis réessayez.",
      );
    }
    return { content: choice.message.content, model: data.model ?? model };
  } catch (error) {
    if (error instanceof LlmError) throw error;
    if (controller.signal.aborted || (error instanceof Error && error.name === "AbortError")) {
      logger.warn("L’appel à 9Router a dépassé le délai maximal.");
      throw new LlmError("Le délai de réponse de 9Router est dépassé (200 secondes).", {
        cause: error,
      });
    }
    if (error instanceof z.ZodError || error instanceof SyntaxError) {
      logger.error("La réponse de 9Router n’a pas le format attendu.");
      throw new LlmError("La réponse de 9Router est invalide. Réessayez.", { cause: error });
    }
    logger.warn("Impossible de joindre le service 9Router.");
    throw new LlmError("Impossible de joindre 9Router. Vérifiez qu’il est démarré.", {
      cause: error,
    });
  } finally {
    clearTimeout(timeout);
  }
}

/** 9Router adapter implementing the shared language-model client contract. */
export const nineRouterClient: LlmClient = {
  chat: chatWithNineRouter,
  modelForFlow: getNineRouterModel,
};
