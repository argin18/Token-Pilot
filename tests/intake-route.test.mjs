import assert from "node:assert/strict";
import test from "node:test";

import { POST } from "../app/api/intake/route.ts";

const originalFetch = globalThis.fetch;
const originalApiKey = process.env.OPENAI_API_KEY;
const originalModel = process.env.OPENAI_INTAKE_MODEL;

function createRequest(body, ip, headers = {}) {
  return new Request("http://localhost/api/intake", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-forwarded-for": ip,
      ...headers,
    },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

function configureIntakeEnvironment() {
  process.env.OPENAI_API_KEY = "sk-route-test";
  process.env.OPENAI_INTAKE_MODEL = "configured-route-test-model";
}

function validExtractionResponse() {
  return new Response(
    JSON.stringify({
      choices: [
        {
          message: {
            content: JSON.stringify({
              workloads: [
                {
                  provider: "openai",
                  modelId: "openai/gpt-6.2-sol",
                  mentionedModel: "GPT-6.2 Sol",
                  taskType: "chat_support",
                  monthlyInputTokens: 2_000_000,
                  monthlyOutputTokens: 500_000,
                  monthlyRequests: 20_000,
                  tokenBasis: "monthly_total",
                  issues: [],
                  assumptions: [],
                },
              ],
              summaryIssues: [],
            }),
          },
        },
      ],
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

test.after(() => {
  globalThis.fetch = originalFetch;
  if (originalApiKey === undefined) {
    delete process.env.OPENAI_API_KEY;
  } else {
    process.env.OPENAI_API_KEY = originalApiKey;
  }
  if (originalModel === undefined) {
    delete process.env.OPENAI_INTAKE_MODEL;
  } else {
    process.env.OPENAI_INTAKE_MODEL = originalModel;
  }
});

test("POST /api/intake returns validated extraction data without configuration", async () => {
  configureIntakeEnvironment();
  let capturedBody = null;
  globalThis.fetch = async (_url, init) => {
    capturedBody = JSON.parse(init.body);
    return validExtractionResponse();
  };

  const response = await POST(
    createRequest(
      {
        description:
          "I use GPT-6.2 Sol for customer support with 2M monthly input tokens, 500K output tokens, and 20K requests.",
      },
      "203.0.113.10",
    ),
  );

  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "no-store");
  assert.equal(capturedBody.model, "configured-route-test-model");
  assert.equal(capturedBody.messages.at(-1).content.includes("2M monthly"), true);

  const payload = await response.json();
  assert.deepEqual(Object.keys(payload), ["extraction"]);
  assert.equal(payload.extraction.status, "extracted");
  assert.equal(payload.extraction.drafts[0].modelId, "openai/gpt-6.2-sol");
});

test("POST /api/intake rejects malformed, oversized, and client-configured requests", async () => {
  configureIntakeEnvironment();
  const malformed = await POST(createRequest("{", "203.0.113.11"));
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error.code, "invalid_request");

  const clientConfiguration = await POST(
    createRequest(
      {
        description: "I use GPT-6.2 Sol for monthly support requests.",
        apiKey: "client-supplied-secret",
        model: "client-supplied-model",
        endpointUrl: "https://untrusted.example",
        fetcher: "client-supplied-fetch-config",
      },
      "203.0.113.12",
    ),
  );
  assert.equal(clientConfiguration.status, 400);

  const oversized = await POST(
    createRequest(
      { description: "x".repeat(20_001) },
      "203.0.113.13",
    ),
  );
  assert.equal(oversized.status, 413);

  const wrongContentType = await POST(
    createRequest(
      { description: "I use GPT-6.2 Sol for monthly support requests." },
      "203.0.113.14",
      { "Content-Type": "text/plain" },
    ),
  );
  assert.equal(wrongContentType.status, 415);
});

test("POST /api/intake sanitizes missing configuration and upstream failures", async () => {
  delete process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_INTAKE_MODEL;
  const missingConfig = await POST(
    createRequest(
      { description: "I use GPT-6.2 Sol for monthly support requests." },
      "203.0.113.15",
    ),
  );
  assert.equal(missingConfig.status, 503);
  assert.equal((await missingConfig.json()).error.code, "missing_api_key");

  configureIntakeEnvironment();
  const upstreamCases = [
    [401, "upstream_auth_error"],
    [429, "upstream_rate_limited"],
    [500, "upstream_error"],
  ];

  for (const [status, expectedCode] of upstreamCases) {
    globalThis.fetch = async () =>
      new Response("upstream detail sk-route-test", { status });
    const upstream = await POST(
      createRequest(
        { description: "I use GPT-6.2 Sol for monthly support requests." },
        `203.0.113.${20 + status}`,
      ),
    );
    const payload = await upstream.json();
    assert.equal(payload.error.code, expectedCode);
    assert.equal(JSON.stringify(payload).includes("sk-route-test"), false);
  }

  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({ choices: [{ message: { content: "not json" } }] }),
      { status: 200 },
    );
  const malformedUpstream = await POST(
    createRequest(
      { description: "I use GPT-6.2 Sol for monthly support requests." },
      "203.0.113.23",
    ),
  );
  assert.equal(malformedUpstream.status, 502);
  assert.equal((await malformedUpstream.json()).error.code, "invalid_ai_json");

  globalThis.fetch = async () => {
    const error = new Error("aborted");
    error.name = "AbortError";
    throw error;
  };
  const timeout = await POST(
    createRequest(
      { description: "I use GPT-6.2 Sol for monthly support requests." },
      "203.0.113.24",
    ),
  );
  assert.equal(timeout.status, 502);
  assert.equal((await timeout.json()).error.code, "upstream_timeout");
});

test("POST /api/intake limits repeated requests per process and client key", async () => {
  configureIntakeEnvironment();
  globalThis.fetch = async () => validExtractionResponse();
  const ip = "203.0.113.30";

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const response = await POST(
      createRequest(
        { description: "I use GPT-6.2 Sol for monthly support requests." },
        ip,
      ),
    );
    assert.equal(response.status, 200);
  }

  const limited = await POST(
    createRequest(
      { description: "I use GPT-6.2 Sol for monthly support requests." },
      ip,
    ),
  );
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).error.code, "rate_limited");
  assert.ok(Number(limited.headers.get("Retry-After")) >= 1);
});
