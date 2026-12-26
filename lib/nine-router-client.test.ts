import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) {
      return nextResolve(pathToFileURL(resolve(`${specifier.slice(2)}.ts`)).href, context);
    }
    return nextResolve(specifier, context);
  },
});

const { chatWithLlm } = await import(pathToFileURL(resolve("lib", "llm.ts")).href);
const { LlmError } = await import(pathToFileURL(resolve("lib", "llm-client.ts")).href);

/** Temporarily replaces process environment values and returns a restoration function. */
function setEnvironment(values: Record<string, string | undefined>): () => void {
  const previous = Object.fromEntries(Object.keys(values).map((key) => [key, process.env[key]]));
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  return () => {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  };
}

test("sends OpenAI-compatible requests with flow model, JSON mode, and optional bearer key", async (t) => {
  const restore = setEnvironment({
    NINE_ROUTER_BASE_URL: "http://router.local:20128/v1/",
    NINE_ROUTER_API_KEY: "synthetic-router-key",
    NINE_ROUTER_MODEL: "synthetic/default",
    NINE_ROUTER_ANALYSIS_MODEL: "synthetic/analysis",
  });
  try {
    const mocked = t.mock.method(
      globalThis,
      "fetch",
      async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
        assert.equal(String(input), "http://router.local:20128/v1/chat/completions");
        assert.equal(init?.method, "POST");
        assert.deepEqual(init?.headers, {
          "Content-Type": "application/json",
          "Authorization": "Bearer synthetic-router-key",
        });
        const request = JSON.parse(String(init?.body));
        assert.deepEqual(request, {
          model: "synthetic/analysis",
          stream: false,
          temperature: 0.1,
          top_p: 0.85,
          response_format: { type: "json_object" },
          messages: [{ role: "user", content: "Synthetic prompt" }],
        });
        return Response.json({
          model: "routed/model",
          choices: [{ finish_reason: "stop", message: { content: " Synthetic result " } }],
        });
      },
    );

    assert.deepEqual(
      await chatWithLlm({ flow: "analysis", prompt: "Synthetic prompt", format: "json" }),
      { content: "Synthetic result", model: "routed/model" },
    );
    assert.equal(mocked.mock.callCount(), 1);
  } finally {
    restore();
  }
});

test("uses the shared model without an API key and omits JSON mode for plain text", async (t) => {
  const restore = setEnvironment({
    NINE_ROUTER_BASE_URL: undefined,
    NINE_ROUTER_API_KEY: undefined,
    NINE_ROUTER_MODEL: "synthetic/shared",
    NINE_ROUTER_CV_MODEL: "",
  });
  try {
    t.mock.method(
      globalThis,
      "fetch",
      async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
        assert.equal(String(input), "http://localhost:20128/v1/chat/completions");
        assert.deepEqual(init?.headers, { "Content-Type": "application/json" });
        const request = JSON.parse(String(init?.body));
        assert.equal(request.model, "synthetic/shared");
        assert.equal(Object.hasOwn(request, "response_format"), false);
        return Response.json({
          choices: [{ message: { content: "Synthetic result" } }],
        });
      },
    );
    assert.deepEqual(await chatWithLlm({ flow: "cv", prompt: "Synthetic prompt" }), {
      content: "Synthetic result",
      model: "synthetic/shared",
    });
  } finally {
    restore();
  }
});

test("requires a model and reports context, HTTP, malformed, and truncated failures safely", async (t) => {
  const restore = setEnvironment({
    NINE_ROUTER_MODEL: undefined,
    NINE_ROUTER_ANALYSIS_MODEL: undefined,
  });
  try {
    const mocked = t.mock.method(globalThis, "fetch");
    await assert.rejects(chatWithLlm({ flow: "analysis", prompt: "Synthetic prompt" }), LlmError);
    assert.equal(mocked.mock.callCount(), 0);

    process.env.NINE_ROUTER_MODEL = "synthetic/model";
    for (const [response, expected] of [
      [
        new Response('{"error":{"message":"context_length_exceeded synthetic-private-marker"}}', {
          status: 400,
        }),
        /fenêtre de contexte/,
      ],
      [new Response("synthetic-private-marker", { status: 503 }), /erreur 503/],
      [Response.json({ choices: [] }), /invalide/],
      [
        Response.json({
          choices: [{ finish_reason: "length", message: { content: "Partial" } }],
        }),
        /incomplète/,
      ],
    ] as const) {
      mocked.mock.mockImplementation(async () => response);
      await assert.rejects(
        chatWithLlm({ flow: "analysis", prompt: "Synthetic prompt" }),
        (error: Error) => {
          assert.ok(error instanceof LlmError);
          assert.match(error.message, expected);
          assert.doesNotMatch(error.message, /synthetic-private-marker/);
          return true;
        },
      );
    }
  } finally {
    restore();
  }
});
