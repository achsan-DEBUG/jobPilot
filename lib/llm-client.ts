import "server-only";

/** Identifies an application workflow that may use a different model. */
export type LlmFlow = "analysis" | "format" | "cv";

/** The normalized input accepted by every language-model adapter. */
export interface LlmChatRequest {
  prompt: string;
  format?: "json";
  model?: string;
  flow?: LlmFlow;
}

/** The normalized result returned by every language-model adapter. */
export interface LlmChatResponse {
  content: string;
  model: string;
}

/** Contract implemented by server-side language-model adapters. */
export interface LlmClient {
  chat(request: LlmChatRequest): Promise<LlmChatResponse>;
  modelForFlow(flow: LlmFlow): string | undefined;
}

/** Safe, user-displayable error raised for language-model failures. */
export class LlmError extends Error {
  override name = "LlmError";
}
