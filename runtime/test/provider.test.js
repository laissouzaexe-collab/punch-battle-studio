import test from "node:test";
import assert from "node:assert/strict";
import { OpenAICompatibleProvider } from "../src/provider.js";

test("provider sends chat completion request and returns normalized result", async () => {
  const originalFetch = globalThis.fetch;
  let request;
  globalThis.fetch = async (url, options) => {
    request = { url, options, body: JSON.parse(options.body) };
    return new Response(JSON.stringify({
      id: "req_test",
      model: "example/free",
      choices: [{ message: { content: "Entrega de teste." } }],
      usage: { total_tokens: 12 }
    }), { status: 200, headers: { "content-type": "application/json" } });
  };
  try {
    const provider = new OpenAICompatibleProvider({
      apiKey: "test-key",
      baseUrl: "https://provider.example/v1",
      requestsPerMinute: 60,
      maxRetries: 0,
      maxOutputTokens: 500,
      temperature: 0.2
    });
    const result = await provider.complete({ model: "example/free", system: "Você é QA.", user: "Teste." });
    assert.equal(request.url, "https://provider.example/v1/chat/completions");
    assert.equal(request.options.headers.Authorization, "Bearer test-key");
    assert.equal(request.body.messages[0].role, "system");
    assert.equal(request.body.messages[1].content, "Teste.");
    assert.equal(result.content, "Entrega de teste.");
    assert.equal(result.model, "example/free");
    assert.equal(result.usage.total_tokens, 12);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("provider fails early when API key is missing", async () => {
  const provider = new OpenAICompatibleProvider({
    apiKey: "", baseUrl: "https://provider.example/v1",
    requestsPerMinute: 60, maxRetries: 0, maxOutputTokens: 100, temperature: 0
  });
  await assert.rejects(
    provider.complete({ model: "example/free", system: "s", user: "u" }),
    /AI_API_KEY/
  );
});
