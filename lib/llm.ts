import "server-only";
import { nineRouterClient } from "@/lib/nine-router-client";
import type { LlmChatRequest, LlmChatResponse, LlmClient, LlmFlow } from "@/lib/llm-client";

/** The currently selected adapter; replace this value to use another LlmClient. */
export const llmClient: LlmClient = nineRouterClient;

/** Returns the model selected by the active adapter for a workflow. */
export function getLlmModel(flow: LlmFlow): string | undefined {
  return llmClient.modelForFlow(flow);
}

/** Sends a workflow request through the selected adapter and its configured model. */
export async function chatWithLlm(
  request: LlmChatRequest & { flow: LlmFlow },
): Promise<LlmChatResponse> {
  const { flow, ...chatRequest } = request;
  const model = chatRequest.model?.trim() || llmClient.modelForFlow(flow);
  return llmClient.chat({ ...chatRequest, flow, ...(model ? { model } : {}) });
}
