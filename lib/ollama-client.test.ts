import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { resolve } from "node:path";
import { test } from "node:test";
import { pathToFileURL } from "node:url";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/"))
      return nextResolve(pathToFileURL(resolve(`${specifier.slice(2)}.ts`)).href, context);
    return nextResolve(specifier, context);
  },
});

const { chatWithOllama, ollamaModel, OllamaError, ollamaClient } = await import(
  pathToFileURL(resolve("lib", "ollama-client.ts")).href
);

test("sends a single server-side chat request with shared defaults and optional JSON output", async (t) => {
  const mocked = t.mock.method(
    globalThis,
    "fetch",
    async (url: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
      assert.equal(url, "http://localhost:11434/api/chat");
      assert.equal(init?.method, "POST");
      assert.deepEqual(init.headers, { "Content-Type": "application/json" });
      assert.ok(init.signal instanceof AbortSignal);
      assert.equal(init.signal.aborted, false);
      const request = JSON.parse(String(init.body));
      assert.deepEqual(request, {
        model: ollamaModel,
        stream: false,
        ...(request.format ? { format: "json" } : {}),
        options: { temperature: 0.1, top_p: 0.85, num_ctx: 16384 },
        messages: [{ role: "user", content: "Synthetic prompt" }],
      });
      return Response.json({
        model: "actual-model",
        done: true,
        message: { content: " Synthetic result " },
      });
    },
  );
  assert.deepEqual(await chatWithOllama({ prompt: "Synthetic prompt", format: "json" }), {
    content: "Synthetic result",
    model: "actual-model",
  });
  assert.deepEqual(await chatWithOllama({ prompt: "Synthetic prompt" }), {
    content: "Synthetic result",
    model: "actual-model",
  });
  assert.equal(mocked.mock.callCount(), 2);
  const requests = mocked.mock.calls.map((call) => JSON.parse(String(call.arguments[1]?.body)));
  assert.equal(requests[0].format, "json");
  assert.equal(Object.hasOwn(requests[1], "format"), false);
});

test("exposes Ollama through the shared LLM client interface", async (t) => {
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
      const request = JSON.parse(String(init?.body));
      assert.equal(request.model, "synthetic-ollama-model");
      return Response.json({
        model: "actual-ollama-model",
        message: { content: "Synthetic response" },
      });
    },
  );
  assert.deepEqual(
    await ollamaClient.chat({ prompt: "Synthetic prompt", model: "synthetic-ollama-model" }),
    { content: "Synthetic response", model: "actual-ollama-model" },
  );
});

test("rejects HTTP and context failures without forwarding raw response content", async (t) => {
  const mocked = t.mock.method(globalThis, "fetch");
  for (const [status, error, expected] of [
    [
      400,
      "synthetic-private-marker: request exceeds the available context size",
      /fenêtre de contexte/,
    ],
    [400, "synthetic-private-marker", /erreur 400/],
    [503, "synthetic-private-marker", /erreur 503/],
  ] as const) {
    mocked.mock.mockImplementation(async () => Response.json({ error }, { status }));
    await assert.rejects(chatWithOllama({ prompt: "Synthetic prompt" }), (failure: Error) => {
      assert.ok(failure instanceof OllamaError);
      assert.match(failure.message, expected);
      assert.doesNotMatch(failure.message, /synthetic-private-marker/);
      return true;
    });
  }
});

test("rejects malformed, empty, and truncated replies", async (t) => {
  const mocked = t.mock.method(globalThis, "fetch");
  const invalid = [
    new Response("synthetic-private-marker", { headers: { "Content-Type": "application/json" } }),
    Response.json({ message: { content: "" } }),
    Response.json({ message: { content: " \n " } }),
    Response.json({ message: { content: 42 } }),
    Response.json({ done: false, message: { content: "Partial" } }),
    Response.json({ done_reason: "length", message: { content: "Partial" } }),
  ];
  for (const response of invalid) {
    mocked.mock.mockImplementation(async () => response);
    await assert.rejects(chatWithOllama({ prompt: "Synthetic prompt" }), (failure: Error) => {
      assert.ok(failure instanceof OllamaError);
      assert.match(failure.message, /invalide|incomplète/);
      assert.doesNotMatch(failure.message, /synthetic-private-marker/);
      return true;
    });
  }
});

test("maps network failure to a safe actionable error", async (t) => {
  const cause = new TypeError("synthetic-private-marker");
  t.mock.method(globalThis, "fetch", async () => {
    throw cause;
  });
  await assert.rejects(chatWithOllama({ prompt: "Synthetic prompt" }), (failure: Error) => {
    assert.ok(failure instanceof OllamaError);
    assert.match(failure.message, /Vérifiez qu’il est démarré/);
    assert.doesNotMatch(failure.message, /synthetic-private-marker/);
    assert.equal(failure.cause, cause);
    return true;
  });
});

test("keeps the timeout active while reading the response body", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const cause = new DOMException("Aborted", "AbortError");
  let readingBody: (() => void) | undefined;
  const started = new Promise<void>((resolve) => {
    readingBody = resolve;
  });
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
      const signal = init?.signal;
      assert.ok(signal);
      const response = Response.json({});
      t.mock.method(response, "json", async () => {
        readingBody?.();
        return new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => reject(cause), { once: true });
        });
      });
      return response;
    },
  );
  const pending = chatWithOllama({ prompt: "Synthetic prompt" });
  const rejected = assert.rejects(pending, (failure: Error) => {
    assert.ok(failure instanceof OllamaError);
    assert.match(failure.message, /délai de réponse/);
    assert.equal(failure.cause, cause);
    return true;
  });
  await started;
  t.mock.timers.tick(200000);
  await rejected;
});

test("clears the timeout after successfully reading the reply", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let signal: AbortSignal | null | undefined;
  t.mock.method(
    globalThis,
    "fetch",
    async (_url: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
      signal = init?.signal;
      return Response.json({ message: { content: "Synthetic result" } });
    },
  );
  assert.deepEqual(await chatWithOllama({ prompt: "Synthetic prompt" }), {
    content: "Synthetic result",
    model: ollamaModel,
  });
  t.mock.timers.tick(200000);
  assert.equal(signal?.aborted, false);
});
