import assert from "node:assert/strict";
import test from "node:test";

import { evaluateModelCostOpportunities } from "../lib/optimization/evaluate-model-cost.ts";
import {
  calculateMonthlyCostExact,
  calculateMonthlyCost,
  calculateSavingsPercent,
} from "../lib/monthly-cost.ts";
import { getModelById } from "../lib/pricing/models.ts";
import { optimizationInputSchema } from "../lib/optimization/validation.ts";
import { formatExactMoney } from "../lib/optimization/format-money.ts";

function groqWorkload(overrides = {}) {
  return {
    id: "workload-groq",
    provider: "groq",
    modelId: "groq/gpt-oss-120b",
    taskType: "chat_support",
    monthlyInputTokens: 1_000_000,
    monthlyOutputTokens: 0,
    monthlyRequests: 1_000,
    ...overrides,
  };
}

test("exact monthly cost agrees with baseline results without losing decimal precision", () => {
  const input = {
    inputTokens: 1_000_000,
    outputTokens: 0,
    inputPricePerMillion: 0.33,
    outputPricePerMillion: 0.71,
  };

  assert.deepEqual(calculateMonthlyCostExact(input), {
    inputCost: { coefficient: "33", scale: 2, currency: "USD" },
    outputCost: { coefficient: "0", scale: 0, currency: "USD" },
    totalCost: { coefficient: "33", scale: 2, currency: "USD" },
  });
  assert.deepEqual(calculateMonthlyCost(input), {
    inputCost: 0.33,
    outputCost: 0,
    totalCost: 0.33,
  });
});

test("exact monthly cost preserves large token-volume decimal values", () => {
  const result = calculateMonthlyCostExact({
    inputTokens: 123_456_789_012,
    outputTokens: 98_765_432_100,
    inputPricePerMillion: 0.075,
    outputPricePerMillion: 0.3,
  });

  assert.deepEqual(result.totalCost, {
    coefficient: "388888888059",
    scale: 7,
    currency: "USD",
  });
});

test("exact-money display preserves sub-micro amounts and groups whole units", () => {
  assert.equal(
    formatExactMoney({ coefficient: "6", scale: 7, currency: "USD" }),
    "$0.0000006",
  );
  assert.equal(
    formatExactMoney({ coefficient: "123456789", scale: 5, currency: "USD" }),
    "$1,234.56789",
  );
});

test("exact-money helpers reject unreasonable scales and coefficient lengths", () => {
  assert.throws(
    () =>
      calculateSavingsPercent(
        { coefficient: "1", scale: 1001, currency: "USD" },
        { coefficient: "1", scale: 0, currency: "USD" },
      ),
    RangeError,
  );
  assert.throws(
    () =>
      calculateSavingsPercent(
        { coefficient: "1".repeat(1001), scale: 0, currency: "USD" },
        { coefficient: "1", scale: 0, currency: "USD" },
      ),
    RangeError,
  );
});

test("model comparison emits a cheaper catalog candidate with exact savings and references", () => {
  const input = {
    workload: groqWorkload(),
    candidateModelIds: ["groq/gpt-oss-20b"],
  };

  const result = evaluateModelCostOpportunities(input);
  assert.equal(result.length, 1);
  assert.equal(result[0].status, "available");
  assert.equal(result[0].currentModelId, "groq/gpt-oss-120b");
  assert.equal(result[0].candidateModelId, "groq/gpt-oss-20b");
  assert.deepEqual(result[0].comparison, {
    baselineMonthlyCost: { coefficient: "33", scale: 2, currency: "USD" },
    optimizedMonthlyCost: { coefficient: "17", scale: 2, currency: "USD" },
    savingsAmount: { coefficient: "16", scale: 2, currency: "USD" },
    savingsPercent: {
      numerator: "1600",
      denominator: "33",
      unit: "percent",
    },
  });
  assert.equal(result[0].explanation.pricingReferences.length, 2);
  assert.ok(
    result[0].explanation.pricingReferences.every(
      (reference) => reference.sourceUrl.startsWith("https://") &&
        /^\d{4}-\d{2}-\d{2}$/.test(reference.verifiedAt),
    ),
  );
  assert.ok(
    result[0].explanation.limitations.includes(
      "Potential cost-saving alternative only. Model quality and suitability have not been validated.",
    ),
  );
});

test("equal-cost and more-expensive candidates are not presented as opportunities", () => {
  const equalResult = evaluateModelCostOpportunities({
    workload: groqWorkload({ monthlyInputTokens: 0 }),
    candidateModelIds: ["groq/gpt-oss-20b"],
  });
  assert.deepEqual(equalResult, []);

  const expensiveResult = evaluateModelCostOpportunities({
    workload: groqWorkload({ modelId: "groq/gpt-oss-20b" }),
    candidateModelIds: ["groq/gpt-oss-120b"],
  });
  assert.deepEqual(expensiveResult, []);
});

test("unknown candidate IDs return unavailable without falling back", () => {
  const result = evaluateModelCostOpportunities({
    workload: groqWorkload(),
    candidateModelIds: ["provider/unknown-model"],
  });

  assert.equal(result.length, 1);
  assert.equal(result[0].status, "unavailable");
  assert.equal(result[0].candidateModelId, "provider/unknown-model");
  assert.equal(result[0].comparison, null);
  assert.equal(result[0].candidateMonthlyCost, null);
});

test("conditional pricing applicability returns unavailable instead of savings", () => {
  const result = evaluateModelCostOpportunities({
    workload: {
      ...groqWorkload(),
      provider: "openai",
      modelId: "openai/gpt-6.3-astra",
    },
    candidateModelIds: ["groq/gpt-oss-20b"],
  });

  assert.equal(result[0].status, "unavailable");
  assert.equal(result[0].comparison, null);
  assert.ok(result[0].explanation.limitations.length > 0);
});

test("multiple candidates keep only cheaper opportunities and explicit unavailable results", () => {
  const result = evaluateModelCostOpportunities({
    workload: groqWorkload(),
    candidateModelIds: [
      "groq/gpt-oss-20b",
      "groq/gpt-oss-120b",
      "missing/model",
    ],
  });

  assert.deepEqual(
    result.map(({ candidateModelId, status }) => ({ candidateModelId, status })),
    [
      { candidateModelId: "groq/gpt-oss-20b", status: "available" },
      { candidateModelId: "missing/model", status: "unavailable" },
    ],
  );
});

test("optimization input validation reuses workload validation and rejects missing or invalid values", () => {
  const valid = optimizationInputSchema.safeParse({
    workload: groqWorkload(),
    candidateModelIds: ["groq/gpt-oss-20b"],
  });
  assert.equal(valid.success, true);

  assert.equal(optimizationInputSchema.safeParse({}).success, false);
  assert.equal(
    optimizationInputSchema.safeParse({
      workload: groqWorkload({ monthlyInputTokens: -1 }),
    }).success,
    false,
  );
  assert.equal(
    optimizationInputSchema.safeParse({
      workload: groqWorkload(),
      candidateModelIds: [""],
    }).success,
    false,
  );
});

test("zero baseline has no opportunities and zero savings percentage is not applicable", () => {
  const result = evaluateModelCostOpportunities({
    workload: groqWorkload({ monthlyInputTokens: 0, monthlyOutputTokens: 0 }),
    candidateModelIds: ["groq/gpt-oss-20b"],
  });

  assert.deepEqual(result, []);
  assert.equal(getModelById("groq/gpt-oss-20b")?.id, "groq/gpt-oss-20b");
  assert.equal(
    calculateSavingsPercent(
      { coefficient: "0", scale: 0, currency: "USD" },
      { coefficient: "0", scale: 0, currency: "USD" },
    ),
    null,
  );
  assert.throws(
    () =>
      calculateSavingsPercent(
        { coefficient: "1", scale: 0, currency: "USD" },
        { coefficient: "0", scale: 0, currency: "USD" },
      ),
    RangeError,
  );
});