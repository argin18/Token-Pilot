import assert from "node:assert/strict";
import test from "node:test";

import {
  calculatePortfolioCost,
  calculateWorkloadCost,
} from "../lib/calculations/workload-cost.ts";
import { sumMonthlyCostBreakdowns } from "../lib/monthly-cost.ts";
import {
  MODEL_CATALOG,
  PROVIDERS,
  getModelById,
  getModelsByProvider,
} from "../lib/pricing/models.ts";
import {
  parseWorkloadEntryForm,
  workloadEntrySchema,
} from "../lib/validation/workload.ts";

test("pricing catalog covers all six required providers with verified metadata", () => {
  const expectedProviders = [
    "openai",
    "anthropic",
    "google_gemini",
    "mistral",
    "deepseek",
    "groq",
  ];

  assert.deepEqual(
    PROVIDERS.map((provider) => provider.id),
    expectedProviders,
  );

  const seenIds = new Set();
  for (const provider of PROVIDERS) {
    const models = getModelsByProvider(provider.id);
    assert.ok(
      models.length >= 2,
      `Expected at least 2 verified models for ${provider.id}`,
    );
  }

  for (const model of MODEL_CATALOG) {
    assert.equal(seenIds.has(model.id), false, `Duplicate model id: ${model.id}`);
    seenIds.add(model.id);

    assert.equal(model.currency, "USD");
    assert.equal(model.unit, "per_1m_tokens");
    assert.ok(Number.isFinite(model.inputPricePerMillion) && model.inputPricePerMillion >= 0);
    assert.ok(Number.isFinite(model.outputPricePerMillion) && model.outputPricePerMillion >= 0);
    assert.match(model.sourceUrl, /^https:\/\//);
    assert.match(model.verifiedAt, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(getModelById(model.id)?.id, model.id);
  }
});

test("validates workload form inputs and rejects empty, negative, invalid, or mismatched entries", () => {
  const parsed = parseWorkloadEntryForm(
    {
      provider: "openai",
      modelId: "openai/gpt-6.2-sol",
      taskType: "code_generation",
      monthlyInputTokens: " 4000000 ",
      monthlyOutputTokens: "1000000",
      monthlyRequests: "25000",
    },
    "workload-1",
  );

  assert.deepEqual(parsed, {
    id: "workload-1",
    provider: "openai",
    modelId: "openai/gpt-6.2-sol",
    taskType: "code_generation",
    monthlyInputTokens: 4_000_000,
    monthlyOutputTokens: 1_000_000,
    monthlyRequests: 25_000,
  });

  const invalidForms = [
    {
      provider: "openai",
      modelId: "openai/gpt-6.2-sol",
      taskType: "chat_support",
      monthlyInputTokens: "",
      monthlyOutputTokens: "0",
      monthlyRequests: "0",
    },
    {
      provider: "openai",
      modelId: "openai/gpt-6.2-sol",
      taskType: "chat_support",
      monthlyInputTokens: "-100",
      monthlyOutputTokens: "0",
      monthlyRequests: "0",
    },
    {
      provider: "openai",
      modelId: "openai/gpt-6.2-sol",
      taskType: "chat_support",
      monthlyInputTokens: "-0",
      monthlyOutputTokens: "0",
      monthlyRequests: "0",
    },
    {
      provider: "openai",
      modelId: "openai/gpt-6.2-sol",
      taskType: "chat_support",
      monthlyInputTokens: "100",
      monthlyOutputTokens: "1.5",
      monthlyRequests: "10",
    },
    {
      provider: "openai",
      modelId: "openai/gpt-6.2-sol",
      taskType: "chat_support",
      monthlyInputTokens: "100",
      monthlyOutputTokens: "0",
      monthlyRequests: "-5",
    },
    {
      provider: "openai",
      modelId: "anthropic/claude-opus-5-5",
      taskType: "chat_support",
      monthlyInputTokens: "1000",
      monthlyOutputTokens: "500",
      monthlyRequests: "10",
    },
    {
      provider: "openai",
      modelId: "openai/non-existent",
      taskType: "chat_support",
      monthlyInputTokens: "1000",
      monthlyOutputTokens: "500",
      monthlyRequests: "10",
    },
  ];

  for (const invalidForm of invalidForms) {
    assert.throws(
      () => parseWorkloadEntryForm(invalidForm, "workload-bad"),
      RangeError,
    );
  }

  const schemaMismatch = workloadEntrySchema.safeParse({
    id: "w-1",
    provider: "groq",
    modelId: "deepseek/deepseek-flash",
    taskType: "summarization",
    monthlyInputTokens: 1000,
    monthlyOutputTokens: 500,
    monthlyRequests: 10,
  });
  assert.equal(schemaMismatch.success, false);
});

test("calculates single workload cost and treats monthlyRequestVolume as metadata only", () => {
  const lowRequests = calculateWorkloadCost({
    id: "w-low",
    provider: "anthropic",
    modelId: "anthropic/claude-sonnet-5-5",
    taskType: "chat_support",
    monthlyInputTokens: 2_000_000,
    monthlyOutputTokens: 500_000,
    monthlyRequests: 100,
  });

  const highRequests = calculateWorkloadCost({
    id: "w-high",
    provider: "anthropic",
    modelId: "anthropic/claude-sonnet-5-5",
    taskType: "chat_support",
    monthlyInputTokens: 2_000_000,
    monthlyOutputTokens: 500_000,
    monthlyRequests: 50_000,
  });

  // Claude Sonnet 5.5: $2/M input, $10/M output => $4 + $5 = $9
  assert.deepEqual(lowRequests.breakdown, {
    inputCost: 4,
    outputCost: 5,
    totalCost: 9,
  });
  assert.deepEqual(highRequests.breakdown, lowRequests.breakdown);
  assert.equal(lowRequests.avgInputTokensPerRequest, 20_000);
  assert.equal(highRequests.avgInputTokensPerRequest, 40);

  const zeroRequests = calculateWorkloadCost({
    id: "w-zero-req",
    provider: "deepseek",
    modelId: "deepseek/deepseek-flash",
    taskType: "classification_extraction",
    monthlyInputTokens: 1_000_000,
    monthlyOutputTokens: 0,
    monthlyRequests: 0,
  });
  assert.equal(zeroRequests.avgInputTokensPerRequest, null);
  assert.equal(zeroRequests.avgOutputTokensPerRequest, null);
});

test("aggregates multiple provider workloads without binary floating-point drift", () => {
  const portfolio = calculatePortfolioCost([
    {
      id: "w-1",
      provider: "openai",
      modelId: "openai/gpt-6-luna",
      taskType: "classification_extraction",
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 0,
      monthlyRequests: 10_000,
    },
    {
      id: "w-2",
      provider: "anthropic",
      modelId: "anthropic/claude-haiku-5-5",
      taskType: "summarization",
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 0,
      monthlyRequests: 5_000,
    },
    {
      id: "w-3",
      provider: "mistral",
      modelId: "mistral/ministral-3-3b",
      taskType: "chat_support",
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 0,
      monthlyRequests: 2_500,
    },
    {
      id: "w-4",
      provider: "google_gemini",
      modelId: "google_gemini/gemini-3.8-flash",
      taskType: "rag_qa",
      monthlyInputTokens: 2_000_000,
      monthlyOutputTokens: 400_000,
      monthlyRequests: 4_000,
    },
    {
      id: "w-5",
      provider: "groq",
      modelId: "groq/gpt-oss-120b",
      taskType: "code_generation",
      monthlyInputTokens: 3_000_000,
      monthlyOutputTokens: 1_000_000,
      monthlyRequests: 1_500,
    },
  ]);

  // 0.1 + 0.1 + 0.1 + (2 * 0.75 = 1.5) + (3 * 0.33 = 0.99) = 2.79 input
  // 0 + 0 + 0 + (0.4 * 3.75 = 1.5) + (1 * 0.71 = 0.71) = 2.21 output
  // total = 5.0
  assert.equal(portfolio.items.length, 5);
  assert.equal(portfolio.totalInputTokens, 8_000_000);
  assert.equal(portfolio.totalOutputTokens, 1_400_000);
  assert.equal(portfolio.totalRequests, 23_000);
  assert.equal(portfolio.totalInputCost, 2.79);
  assert.equal(portfolio.totalOutputCost, 2.21);
  assert.equal(portfolio.totalMonthlyCost, 5);
});

test("supports editing and removing workloads with deterministic recalculation", () => {
  const initialEntries = [
    {
      id: "w-1",
      provider: "openai",
      modelId: "openai/gpt-6.3-astra",
      taskType: "reasoning_analysis",
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 500_000,
      monthlyRequests: 1_000,
    },
    {
      id: "w-2",
      provider: "deepseek",
      modelId: "deepseek/deepseek-v4-pro",
      taskType: "code_generation",
      monthlyInputTokens: 2_000_000,
      monthlyOutputTokens: 500_000,
      monthlyRequests: 2_000,
    },
  ];

  const firstRun = calculatePortfolioCost(initialEntries);
  const secondRun = calculatePortfolioCost(initialEntries);
  assert.deepEqual(firstRun, secondRun);

  // Edit w-1 to GPT-6 Luna ($0.10 / $0.50)
  const afterEdit = calculatePortfolioCost([
    {
      ...initialEntries[0],
      modelId: "openai/gpt-6-luna",
    },
    initialEntries[1],
  ]);

  // w-1: 0.1 + 0.25 = 0.35; w-2: 2.64 + 1.98 = 4.62 => total 4.97
  assert.equal(afterEdit.totalInputCost, 2.74);
  assert.equal(afterEdit.totalOutputCost, 2.23);
  assert.equal(afterEdit.totalMonthlyCost, 4.97);

  // Remove w-2
  const afterRemove = calculatePortfolioCost([
    {
      ...initialEntries[0],
      modelId: "openai/gpt-6-luna",
    },
  ]);
  assert.equal(afterRemove.items.length, 1);
  assert.equal(afterRemove.totalMonthlyCost, 0.35);
});

test("sumMonthlyCostBreakdowns preserves decimal precision and rejects invalid values", () => {
  const summed = sumMonthlyCostBreakdowns([
    { inputCost: 0.1, outputCost: 0.2, totalCost: 0.3 },
    { inputCost: 0.2, outputCost: 0.4, totalCost: 0.6 },
  ]);

  assert.deepEqual(summed, {
    inputCost: 0.3,
    outputCost: 0.6,
    totalCost: 0.9,
  });

  assert.throws(
    () =>
      sumMonthlyCostBreakdowns([
        { inputCost: -1, outputCost: 0, totalCost: -1 },
      ]),
    RangeError,
  );
});
