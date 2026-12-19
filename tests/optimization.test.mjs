import assert from "node:assert/strict";
import test from "node:test";

import { evaluateModelCostOpportunities } from "../lib/optimization/evaluate-model-cost.ts";
import {
  evaluateCommittedCapacityOpportunity,
} from "../lib/optimization/evaluate-committed-capacity.ts";
import {
  calculateMonthlyCostExact,
  calculateMonthlyCost,
  calculateSavingsPercent,
  multiplyExactMoneyByFraction,
  subtractExactMoney,
} from "../lib/monthly-cost.ts";
import { getModelById } from "../lib/pricing/models.ts";
import {
  committedCapacityInputSchema,
  optimizationInputSchema,
} from "../lib/optimization/validation.ts";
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

test("exact-money fraction multiplication preserves terminating decimal precision", () => {
  assert.deepEqual(
    multiplyExactMoneyByFraction(
      { coefficient: "1", scale: 0, currency: "USD" },
      1n,
      8n,
    ),
    { coefficient: "125", scale: 3, currency: "USD" },
  );
  assert.deepEqual(
    multiplyExactMoneyByFraction(
      { coefficient: "33", scale: 2, currency: "USD" },
      20n,
      100n,
    ),
    { coefficient: "66", scale: 3, currency: "USD" },
  );
  assert.deepEqual(
    multiplyExactMoneyByFraction(
      { coefficient: "3", scale: 2, currency: "USD" },
      1n,
      3n,
    ),
    { coefficient: "1", scale: 2, currency: "USD" },
  );
});

test("exact-money fraction multiplication rejects non-terminating and invalid fractions", () => {
  const dollar = { coefficient: "1", scale: 0, currency: "USD" };

  assert.throws(() => multiplyExactMoneyByFraction(dollar, 1n, 3n), RangeError);
  assert.throws(() => multiplyExactMoneyByFraction(dollar, -1n, 2n), RangeError);
  assert.throws(() => multiplyExactMoneyByFraction(dollar, 1n, 0n), RangeError);
  assert.throws(() => multiplyExactMoneyByFraction(dollar, 1n, 2), RangeError);
  assert.throws(
    () =>
      multiplyExactMoneyByFraction(
        { coefficient: "-1", scale: 0, currency: "USD" },
        1n,
        2n,
      ),
    RangeError,
  );
  assert.throws(
    () => multiplyExactMoneyByFraction(dollar, 1n, BigInt(2) ** BigInt(1001)),
    RangeError,
  );
});

test("eligible committed capacity produces exactly the assumed 20 percent saving", () => {
  const result = evaluateCommittedCapacityOpportunity({
    workload: groqWorkload(),
    eligibility: "eligible",
    eligibilityBasis: "The workload is covered by the planned commitment.",
  });

  assert.equal(result.status, "available");
  assert.deepEqual(result.comparison, {
    baselineMonthlyCost: { coefficient: "33", scale: 2, currency: "USD" },
    optimizedMonthlyCost: { coefficient: "264", scale: 3, currency: "USD" },
    savingsAmount: { coefficient: "66", scale: 3, currency: "USD" },
    savingsPercent: { numerator: "20", denominator: "1", unit: "percent" },
  });
  assert.equal(
    result.explanation.discountDisclosure,
    "Illustrative 20% committed-capacity discount based on the assignment assumption. Actual provider eligibility and contract pricing have not been verified.",
  );
  assert.deepEqual(
    subtractExactMoney(
      result.comparison.baselineMonthlyCost,
      result.comparison.optimizedMonthlyCost,
    ),
    result.comparison.savingsAmount,
  );
});

test("ineligible and unknown committed capacity workloads do not claim savings", () => {
  const ineligible = evaluateCommittedCapacityOpportunity({
    workload: groqWorkload(),
    eligibility: "ineligible",
    eligibilityBasis: "No commitment covers this workload.",
  });
  assert.equal(ineligible.status, "ineligible");
  assert.equal(ineligible.comparison, null);

  const unknown = evaluateCommittedCapacityOpportunity({
    workload: groqWorkload(),
    eligibility: "unknown",
    eligibilityBasis: "Contract coverage has not been reviewed.",
  });
  assert.equal(unknown.status, "needs_input");
  assert.equal(unknown.comparison, null);
});

test("missing committed-capacity eligibility or basis returns needs_input without inference", () => {
  const missingEligibility = evaluateCommittedCapacityOpportunity({
    workload: groqWorkload(),
    eligibilityBasis: "The team expects a commitment.",
  });
  assert.equal(missingEligibility.status, "needs_input");

  const missingBasis = evaluateCommittedCapacityOpportunity({
    workload: groqWorkload(),
    eligibility: "eligible",
  });
  assert.equal(missingBasis.status, "needs_input");

  const noDecision = evaluateCommittedCapacityOpportunity({
    workload: groqWorkload({
      provider: "anthropic",
      modelId: "anthropic/claude-haiku-5-5",
      monthlyInputTokens: 9_999_999,
      monthlyOutputTokens: 1_234_567,
    }),
  });
  assert.equal(noDecision.status, "needs_input");
});

test("committed-capacity validation rejects blank bases and invalid eligibility values", () => {
  assert.equal(
    committedCapacityInputSchema.safeParse({
      workload: groqWorkload(),
      eligibility: "eligible",
      eligibilityBasis: "   ",
    }).success,
    false,
  );
  assert.throws(
    () =>
      evaluateCommittedCapacityOpportunity({
        workload: groqWorkload(),
        eligibility: "eligible",
        eligibilityBasis: "   ",
      }),
    RangeError,
  );
  assert.equal(
    committedCapacityInputSchema.safeParse({
      workload: groqWorkload(),
      eligibility: "automatic",
      eligibilityBasis: "A basis.",
    }).success,
    false,
  );
});

test("zero usage and multiple eligible workloads remain exact and independent", () => {
  const zero = evaluateCommittedCapacityOpportunity({
    workload: groqWorkload({ monthlyInputTokens: 0, monthlyOutputTokens: 0 }),
    eligibility: "eligible",
    eligibilityBasis: "The commitment covers this inactive workload.",
  });
  assert.equal(zero.status, "available");
  assert.deepEqual(zero.comparison, {
    baselineMonthlyCost: { coefficient: "0", scale: 0, currency: "USD" },
    optimizedMonthlyCost: { coefficient: "0", scale: 0, currency: "USD" },
    savingsAmount: { coefficient: "0", scale: 0, currency: "USD" },
    savingsPercent: null,
  });

  const first = evaluateCommittedCapacityOpportunity({
    workload: groqWorkload({ id: "first" }),
    eligibility: "eligible",
    eligibilityBasis: "First independent commitment decision.",
  });
  const second = evaluateCommittedCapacityOpportunity({
    workload: groqWorkload({ id: "second", monthlyInputTokens: 2_000_000 }),
    eligibility: "eligible",
    eligibilityBasis: "Second independent commitment decision.",
  });
  assert.equal(first.status, "available");
  assert.equal(second.status, "available");
  assert.deepEqual(first.comparison.savingsAmount, {
    coefficient: "66",
    scale: 3,
    currency: "USD",
  });
  assert.deepEqual(second.comparison.savingsAmount, {
    coefficient: "132",
    scale: 3,
    currency: "USD",
  });
});

test("conditional baseline pricing returns unavailable rather than a committed-capacity saving", () => {
  const result = evaluateCommittedCapacityOpportunity({
    workload: groqWorkload({
      provider: "openai",
      modelId: "openai/gpt-6.3-astra",
    }),
    eligibility: "eligible",
    eligibilityBasis: "The contract is expected to cover this workload.",
  });

  assert.equal(result.status, "unavailable");
  assert.equal(result.comparison, null);
  assert.ok(result.explanation.limitations[0].includes("272K"));
});
