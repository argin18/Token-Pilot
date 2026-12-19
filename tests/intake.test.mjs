import assert from "node:assert/strict";
import test from "node:test";

import {
  IntakeServiceError,
  GROQ_INTAKE_MAX_COMPLETION_TOKENS,
  buildIntakeSystemPrompt,
  extractWorkloadsWithGroq,
  requireGroqIntakeConfig,
} from "../lib/ai/extract-workloads.ts";
import {
  intakeRequestSchema,
  validateExtractedDrafts,
} from "../lib/validation/intake.ts";

test("intakeRequestSchema rejects empty, short, or oversized descriptions", () => {
  assert.equal(intakeRequestSchema.safeParse({ description: "" }).success, false);
  assert.equal(
    intakeRequestSchema.safeParse({ description: "   short   " }).success,
    false,
  );
  assert.equal(
    intakeRequestSchema.safeParse({ description: "x".repeat(4001) }).success,
    false,
  );

  const valid = intakeRequestSchema.safeParse({
    description:
      "  I use Claude Sonnet 5.5 for customer support with 2M input tokens per month.  ",
  });
  assert.equal(valid.success, true);
});

test("requireGroqIntakeConfig enforces GROQ_API_KEY and GROQ_INTAKE_MODEL without fallback", () => {
  assert.throws(
    () => requireGroqIntakeConfig({ GROQ_INTAKE_MODEL: "openai/gpt-oss-20b" }),
    (error) =>
      error instanceof IntakeServiceError &&
      error.statusCode === 503 &&
      error.code === "missing_api_key",
  );

  assert.throws(
    () => requireGroqIntakeConfig({ GROQ_API_KEY: "gsk-test" }),
    (error) =>
      error instanceof IntakeServiceError &&
      error.statusCode === 503 &&
      error.code === "missing_intake_model",
  );

  assert.deepEqual(
    requireGroqIntakeConfig({
      GROQ_API_KEY: " gsk-test ",
      GROQ_INTAKE_MODEL: " openai/gpt-oss-20b ",
    }),
    {
      apiKey: "gsk-test",
      model: "openai/gpt-oss-20b",
    },
  );
});

test("validateExtractedDrafts accepts valid catalog workloads and multi-workload outputs", () => {
  const result = validateExtractedDrafts({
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
      {
        provider: "anthropic",
        modelId: "anthropic/claude-haiku-5-5",
        mentionedModel: "Claude Haiku 5.5",
        taskType: "classification_extraction",
        monthlyInputTokens: 5_000_000,
        monthlyOutputTokens: 1_000_000,
        monthlyRequests: 100_000,
        tokenBasis: "monthly_total",
        issues: [],
        assumptions: [],
      },
    ],
    summaryIssues: [],
  });

  assert.equal(result.status, "extracted");
  assert.equal(result.drafts.length, 2);
  assert.deepEqual(result.drafts[0].issues, []);
  assert.deepEqual(result.drafts[1].issues, []);
});

test("validateExtractedDrafts preserves uncataloged model names and flags missing catalog match", () => {
  const result = validateExtractedDrafts({
    workloads: [
      {
        provider: "openai",
        modelId: "openai/gpt-4o",
        mentionedModel: "GPT-4o",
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
  });

  assert.equal(result.status, "needs_clarification");
  assert.equal(result.drafts[0].provider, "openai");
  assert.equal(result.drafts[0].modelId, null);
  assert.equal(result.drafts[0].mentionedModel, "GPT-4o");
  assert.ok(
    result.drafts[0].issues.some((msg) => msg.includes("GPT-4o")),
  );
});

test("validateExtractedDrafts refuses to guess token splits or multiply per-request tokens", () => {
  const perRequest = validateExtractedDrafts({
    workloads: [
      {
        provider: "anthropic",
        modelId: "anthropic/claude-sonnet-5-5",
        mentionedModel: "Claude Sonnet 5.5",
        taskType: "summarization",
        monthlyInputTokens: 1_000,
        monthlyOutputTokens: 300,
        monthlyRequests: 20_000,
        tokenBasis: "per_request",
        issues: [],
        assumptions: [],
      },
    ],
    summaryIssues: [],
  });

  assert.equal(perRequest.status, "needs_clarification");
  assert.equal(perRequest.drafts[0].monthlyInputTokens, null);
  assert.equal(perRequest.drafts[0].monthlyOutputTokens, null);
  assert.ok(
    perRequest.drafts[0].issues.some((msg) => msg.includes("per request")),
  );

  const combinedTotal = validateExtractedDrafts({
    workloads: [
      {
        provider: "mistral",
        modelId: "mistral/mistral-small-4",
        mentionedModel: "Mistral Small 4",
        taskType: "chat_support",
        monthlyInputTokens: 3_000_000,
        monthlyOutputTokens: 0,
        monthlyRequests: 10_000,
        tokenBasis: "combined_total",
        issues: [],
        assumptions: [],
      },
    ],
    summaryIssues: [],
  });

  assert.equal(combinedTotal.status, "needs_clarification");
  assert.equal(combinedTotal.drafts[0].monthlyInputTokens, null);
  assert.equal(combinedTotal.drafts[0].monthlyOutputTokens, null);
  assert.ok(
    combinedTotal.drafts[0].issues.some((msg) =>
      msg.includes("input/output split"),
    ),
  );
});

test("buildIntakeSystemPrompt includes verified catalog IDs and prohibits cost calculation", () => {
  const prompt = buildIntakeSystemPrompt();
  assert.match(prompt, /NEVER calculate costs/i);
  assert.match(
    prompt,
    /NEVER estimate, invent, round, convert, or infer token counts or request volumes/i,
  );
  assert.match(prompt, /requires user confirmation before it can be used/i);
  assert.match(prompt, /anthropic\/claude-sonnet-5-5/);
  assert.match(prompt, /groq\/gpt-oss-120b/);
});

test("extractWorkloadsWithGroq sends strict json_schema request and validates response", async () => {
  let capturedBody = null;
  let capturedAuthHeader = null;
  let capturedUrl = null;

  const mockFetch = async (url, init) => {
    capturedUrl = url;
    capturedBody = JSON.parse(init.body);
    capturedAuthHeader = init.headers.Authorization;

    return new Response(
      JSON.stringify({
        choices: [
          {
            message: {
              content: JSON.stringify({
                workloads: [
                  {
                    provider: "openai",
                    modelId: null,
                    mentionedModel: "GPT-4o",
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
        usage: {
          prompt_tokens: 420,
          completion_tokens: 85,
          total_tokens: 505,
        },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };

  const result = await extractWorkloadsWithGroq(
    "I use GPT-4o for customer support. Every month I process around 2 million input tokens, 500,000 output tokens, and 20,000 requests.",
    {
      apiKey: "gsk-unit-test",
      model: "openai/gpt-oss-20b",
      fetcher: mockFetch,
    },
  );

  assert.equal(capturedAuthHeader, "Bearer gsk-unit-test");
  assert.equal(
    capturedUrl,
    "https://api.groq.com/openai/v1/chat/completions",
  );
  assert.equal(capturedBody.model, "openai/gpt-oss-20b");
  assert.equal(capturedBody.response_format.type, "json_schema");
  assert.equal(capturedBody.response_format.json_schema.strict, true);
  assert.equal(
    capturedBody.max_completion_tokens,
    GROQ_INTAKE_MAX_COMPLETION_TOKENS,
  );
  assert.equal(
    capturedBody.response_format.json_schema.schema.properties.workloads.maxItems,
    12,
  );
  assert.equal(result.extraction.status, "needs_clarification");
  assert.equal(result.extraction.drafts[0].mentionedModel, "GPT-4o");
  assert.equal(result.extraction.drafts[0].modelId, null);
  assert.deepEqual(result.usage, {
    promptTokens: 420,
    completionTokens: 85,
    totalTokens: 505,
  });
});

test("extractWorkloadsWithGroq sanitizes upstream HTTP and schema errors without leaking secrets", async () => {
  await assert.rejects(
    () =>
      extractWorkloadsWithGroq(
        "I use OpenAI for customer support with 1M input tokens per month.",
        {
          apiKey: "gsk-secret-key-must-never-leak",
          model: "openai/gpt-oss-20b",
          fetcher: async () =>
            new Response(
              JSON.stringify({
                error: {
                  message: "Incorrect API key gsk-secret-key-must-never-leak",
                },
              }),
              { status: 401 },
            ),
        },
      ),
    (error) =>
      error instanceof IntakeServiceError &&
      error.statusCode === 502 &&
      !error.message.includes("gsk-secret-key-must-never-leak"),
  );

  await assert.rejects(
    () =>
      extractWorkloadsWithGroq(
        "I use OpenAI for customer support with 1M input tokens per month.",
        {
          apiKey: "gsk-unit-test",
          model: "openai/gpt-oss-20b",
          fetcher: async () => new Response("rate limited", { status: 429 }),
        },
      ),
    (error) =>
      error instanceof IntakeServiceError && error.statusCode === 429,
  );

  await assert.rejects(
    () =>
      extractWorkloadsWithGroq(
        "I use OpenAI for customer support with 1M input tokens per month.",
        {
          apiKey: "gsk-unit-test",
          model: "openai/gpt-oss-20b",
          fetcher: async () =>
            new Response(
              JSON.stringify({
                choices: [{ message: { content: "{\"unexpected\": true}" } }],
              }),
              { status: 200 },
            ),
        },
      ),
    (error) =>
      error instanceof IntakeServiceError &&
      error.statusCode === 502 &&
      error.code === "invalid_ai_schema",
  );
});

function validRawWorkload(overrides = {}) {
  return {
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
    ...overrides,
  };
}

test("validateExtractedDrafts rejects provider-model mismatches and normalizes an omitted provider", () => {
  const mismatch = validateExtractedDrafts({
    workloads: [
      validRawWorkload({
        provider: "anthropic",
        modelId: "openai/gpt-6.2-sol",
      }),
    ],
    summaryIssues: [],
  });

  assert.equal(mismatch.status, "needs_clarification");
  assert.equal(mismatch.drafts[0].provider, "anthropic");
  assert.equal(mismatch.drafts[0].modelId, null);
  assert.ok(
    mismatch.drafts[0].issues.some((issue) => issue.includes("does not belong")),
  );

  const normalized = validateExtractedDrafts({
    workloads: [validRawWorkload({ provider: null })],
    summaryIssues: [],
  });

  assert.equal(normalized.status, "extracted");
  assert.equal(normalized.drafts[0].provider, "openai");
});

test("validateExtractedDrafts flags missing, negative, fractional, and unsafe numeric values", () => {
  const missing = validateExtractedDrafts({
    workloads: [
      validRawWorkload({
        monthlyInputTokens: null,
        monthlyOutputTokens: null,
        monthlyRequests: null,
      }),
    ],
    summaryIssues: [],
  });

  assert.equal(missing.status, "needs_clarification");
  assert.ok(missing.drafts[0].issues.some((issue) => issue.includes("input tokens")));
  assert.ok(missing.drafts[0].issues.some((issue) => issue.includes("output tokens")));
  assert.ok(missing.drafts[0].issues.some((issue) => issue.includes("request volume")));

  for (const [field, value] of [
    ["monthlyInputTokens", -1],
    ["monthlyOutputTokens", 1.5],
    ["monthlyRequests", Number.MAX_SAFE_INTEGER + 1],
  ]) {
    const result = validateExtractedDrafts({
      workloads: [validRawWorkload({ [field]: value })],
      summaryIssues: [],
    });

    assert.equal(result.status, "needs_clarification");
    assert.equal(result.drafts[0][field], null);
    assert.ok(
      result.drafts[0].issues.some((issue) =>
        issue.includes("whole, non-negative"),
      ),
    );
  }

  const incomplete = validRawWorkload();
  delete incomplete.monthlyRequests;
  assert.throws(
    () => validateExtractedDrafts({ workloads: [incomplete], summaryIssues: [] }),
    /monthlyRequests/,
  );
});

test("intake schemas bound draft collections and user-facing text", () => {
  const tooManyDrafts = Array.from({ length: 13 }, () => validRawWorkload());
  assert.throws(
    () => validateExtractedDrafts({ workloads: tooManyDrafts, summaryIssues: [] }),
    /Too big/,
  );

  assert.throws(
    () =>
      validateExtractedDrafts({
        workloads: [validRawWorkload({ mentionedModel: "m".repeat(161) })],
        summaryIssues: [],
      }),
    /Too big/,
  );
});

test("extractWorkloadsWithGroq handles refusal, malformed responses, timeout, and upstream failures", async () => {
  const options = { apiKey: "gsk-unit-test", model: "openai/gpt-oss-20b" };

  const rejectedCases = [
    {
      code: "upstream_refusal",
      fetcher: async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { refusal: "Cannot comply" } }] }),
          { status: 200 },
        ),
    },
    {
      code: "invalid_upstream_json",
      fetcher: async () => new Response("not json", { status: 200 }),
    },
    {
      code: "invalid_ai_json",
      fetcher: async () =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: "not json" } }] }),
          { status: 200 },
        ),
    },
    {
      code: "upstream_auth_error",
      fetcher: async () => new Response("forbidden", { status: 403 }),
    },
    {
      code: "upstream_error",
      fetcher: async () => new Response("server error", { status: 500 }),
    },
    {
      code: "upstream_unavailable",
      fetcher: async () => {
        throw new Error("network unavailable");
      },
    },
  ];

  for (const { code, fetcher } of rejectedCases) {
    await assert.rejects(
      () =>
        extractWorkloadsWithGroq(
          "I use GPT-6.2 Sol for support with monthly totals.",
          { ...options, fetcher },
        ),
      (error) => error instanceof IntakeServiceError && error.code === code,
    );
  }

  await assert.rejects(
    () =>
      extractWorkloadsWithGroq(
        "I use GPT-6.2 Sol for support with monthly totals.",
        {
          ...options,
          timeoutMs: 1,
          fetcher: (_url, init) =>
            new Promise((_resolve, reject) => {
              init.signal.addEventListener("abort", () => {
                const error = new Error("aborted");
                error.name = "AbortError";
                reject(error);
              });
            }),
        },
      ),
    (error) =>
      error instanceof IntakeServiceError && error.code === "upstream_timeout",
  );
});
