import assert from "node:assert/strict";
import test from "node:test";

import {
  BATCH_PROCESSING_DISCLAIMER,
  evaluateBatchProcessingOpportunity,
  reconcileBatchProcessingFormState,
  supportsReliableBatchProcessing,
} from "../lib/optimization/evaluate-batch-processing.ts";
import {
  checkStrategyCompatibility,
  evaluatePortfolioCombinedPlan,
  evaluateWorkloadCombinedPlan,
  reconcilePortfolioPlanSelections,
  reconcileWorkloadPlanSelection,
} from "../lib/optimization/evaluate-combined-plan.ts";
import {
  INTELLIGENT_ROUTING_DISCLAIMER,
  INTELLIGENT_ROUTING_SAME_TOKEN_MIX_ASSUMPTION,
  evaluateIntelligentRoutingOpportunity,
  parseOptionalRoutedSharePercent,
  reconcileIntelligentRoutingFormState,
  supportsReliableIntelligentRouting,
} from "../lib/optimization/evaluate-intelligent-routing.ts";
import { evaluateModelCostOpportunities } from "../lib/optimization/evaluate-model-cost.ts";
import {
  evaluateCommittedCapacityOpportunity,
} from "../lib/optimization/evaluate-committed-capacity.ts";
import {
  evaluatePromptCachingOpportunity,
  PROMPT_CACHING_OBSERVED_USAGE_DISCLAIMER,
  reconcilePromptCachingFormState,
  supportsReliablePromptCaching,
} from "../lib/optimization/evaluate-prompt-caching.ts";
import {
  calculateMonthlyCostExact,
  calculateMonthlyCost,
  calculateSavingsPercent,
  compareExactMoney,
  multiplyExactMoneyByFraction,
  subtractExactMoney,
  sumExactMoney,
} from "../lib/monthly-cost.ts";
import { MODEL_CATALOG, getModelById } from "../lib/pricing/models.ts";
import {
  batchProcessingInputSchema,
  committedCapacityInputSchema,
  intelligentRoutingInputSchema,
  optimizationInputSchema,
  promptCachingInputSchema,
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

test("exact-money summation preserves normalized decimal precision", () => {
  assert.deepEqual(
    sumExactMoney([
      { coefficient: "33", scale: 2, currency: "USD" },
      { coefficient: "825", scale: 4, currency: "USD" },
      { coefficient: "71", scale: 2, currency: "USD" },
    ]),
    { coefficient: "11225", scale: 4, currency: "USD" },
  );
});

test("Groq prompt caching uses provider-reported cached reads with exact costs", () => {
  const result = evaluatePromptCachingOpportunity({
    workload: groqWorkload({ monthlyOutputTokens: 1_000_000 }),
    monthlyCachedReadInputTokens: 500_000,
  });

  assert.equal(result.status, "available");
  assert.deepEqual(result.comparison, {
    baselineMonthlyCost: { coefficient: "104", scale: 2, currency: "USD" },
    optimizedMonthlyCost: { coefficient: "9575", scale: 4, currency: "USD" },
    savingsAmount: { coefficient: "825", scale: 4, currency: "USD" },
    savingsPercent: { numerator: "825", denominator: "104", unit: "percent" },
    uncachedInputCost: { coefficient: "165", scale: 3, currency: "USD" },
    cachedReadInputCost: { coefficient: "825", scale: 4, currency: "USD" },
    cacheWriteCost: { coefficient: "0", scale: 0, currency: "USD" },
    outputCost: { coefficient: "71", scale: 2, currency: "USD" },
  });
  assert.equal(
    result.explanation.observedUsageDisclaimer,
    PROMPT_CACHING_OBSERVED_USAGE_DISCLAIMER,
  );
});

test("prompt caching separates mixed cached and uncached input without double counting", () => {
  const result = evaluatePromptCachingOpportunity({
    workload: groqWorkload(),
    monthlyCachedReadInputTokens: 400_000,
  });

  assert.equal(result.status, "available");
  assert.deepEqual(result.comparison.uncachedInputCost, {
    coefficient: "198",
    scale: 3,
    currency: "USD",
  });
  assert.deepEqual(result.comparison.cachedReadInputCost, {
    coefficient: "66",
    scale: 3,
    currency: "USD",
  });
  assert.deepEqual(result.comparison.optimizedMonthlyCost, {
    coefficient: "264",
    scale: 3,
    currency: "USD",
  });
  assert.deepEqual(
    sumExactMoney([
      result.comparison.uncachedInputCost,
      result.comparison.cachedReadInputCost,
      result.comparison.cacheWriteCost,
      result.comparison.outputCost,
    ]),
    result.comparison.optimizedMonthlyCost,
  );
});

test("prompt caching distinguishes missing and zero observed cache reads", () => {
  const missing = evaluatePromptCachingOpportunity({
    workload: groqWorkload(),
  });
  assert.equal(missing.status, "needs_input");
  assert.equal(missing.comparison, null);

  const zero = evaluatePromptCachingOpportunity({
    workload: groqWorkload(),
    monthlyCachedReadInputTokens: 0,
  });
  assert.equal(zero.status, "ineligible");
  assert.equal(zero.comparison, null);
});

test("prompt caching rejects invalid and excessive observed cache-read counts", () => {
  assert.equal(
    promptCachingInputSchema.safeParse({
      workload: groqWorkload(),
      monthlyCachedReadInputTokens: -1,
    }).success,
    false,
  );
  assert.equal(
    promptCachingInputSchema.safeParse({
      workload: groqWorkload(),
      monthlyCachedReadInputTokens: 1_000_001,
    }).success,
    false,
  );
  assert.throws(
    () =>
      evaluatePromptCachingOpportunity({
        workload: groqWorkload(),
        monthlyCachedReadInputTokens: Number.MAX_SAFE_INTEGER + 1,
      }),
    RangeError,
  );
});

test("prompt caching keeps unsupported and conditional pricing unavailable", () => {
  const noCachePrice = evaluatePromptCachingOpportunity({
    workload: groqWorkload({
      provider: "google_gemini",
      modelId: "google_gemini/gemini-2.5-flash-lite",
    }),
    monthlyCachedReadInputTokens: 500_000,
  });
  assert.equal(noCachePrice.status, "unavailable");
  assert.equal(noCachePrice.comparison, null);

  const conditional = evaluatePromptCachingOpportunity({
    workload: groqWorkload({
      provider: "openai",
      modelId: "openai/gpt-6.3-astra",
    }),
    monthlyCachedReadInputTokens: 500_000,
  });
  assert.equal(conditional.status, "unavailable");
  assert.equal(conditional.comparison, null);
});

test("prompt-caching workloads evaluate independently and retain zero-baseline percentage behavior", () => {
  const first = evaluatePromptCachingOpportunity({
    workload: groqWorkload({ id: "cache-first" }),
    monthlyCachedReadInputTokens: 100_000,
  });
  const second = evaluatePromptCachingOpportunity({
    workload: groqWorkload({ id: "cache-second", monthlyInputTokens: 2_000_000 }),
    monthlyCachedReadInputTokens: 1_000_000,
  });

  assert.equal(first.status, "available");
  assert.equal(second.status, "available");
  assert.notDeepEqual(
    first.comparison.savingsAmount,
    second.comparison.savingsAmount,
  );
  assert.equal(
    calculateSavingsPercent(
      { coefficient: "0", scale: 0, currency: "USD" },
      { coefficient: "0", scale: 0, currency: "USD" },
    ),
    null,
  );
});

test("only Groq GPT-OSS models support reliable prompt caching and gpt-oss-20b calculates exact savings", () => {
  const supportedIds = MODEL_CATALOG.filter(supportsReliablePromptCaching).map(
    (model) => model.id,
  );
  assert.deepEqual(supportedIds, ["groq/gpt-oss-120b", "groq/gpt-oss-20b"]);

  const result = evaluatePromptCachingOpportunity({
    workload: groqWorkload({
      id: "workload-groq-20b",
      modelId: "groq/gpt-oss-20b",
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 500_000,
    }),
    monthlyCachedReadInputTokens: 400_000,
  });

  assert.equal(result.status, "available");
  assert.deepEqual(result.comparison, {
    baselineMonthlyCost: { coefficient: "35", scale: 2, currency: "USD" },
    optimizedMonthlyCost: { coefficient: "316", scale: 3, currency: "USD" },
    savingsAmount: { coefficient: "34", scale: 3, currency: "USD" },
    savingsPercent: { numerator: "68", denominator: "7", unit: "percent" },
    uncachedInputCost: { coefficient: "102", scale: 3, currency: "USD" },
    cachedReadInputCost: { coefficient: "34", scale: 3, currency: "USD" },
    cacheWriteCost: { coefficient: "0", scale: 0, currency: "USD" },
    outputCost: { coefficient: "18", scale: 2, currency: "USD" },
  });
});

test("Anthropic Opus and Sonnet return unavailable for prompt caching without verified policy metadata", () => {
  for (const modelId of [
    "anthropic/claude-opus-5-5",
    "anthropic/claude-sonnet-5-5",
  ]) {
    const result = evaluatePromptCachingOpportunity({
      workload: groqWorkload({
        provider: "anthropic",
        modelId,
      }),
      monthlyCachedReadInputTokens: 500_000,
    });

    assert.equal(result.status, "unavailable");
    assert.equal(result.cacheReadInputSupported, false);
    assert.equal(result.comparison, null);
  }
});

test("prompt caching supports 100% cached input and zero total input with zero cached reads", () => {
  const fullCache = evaluatePromptCachingOpportunity({
    workload: groqWorkload(),
    monthlyCachedReadInputTokens: 1_000_000,
  });

  assert.equal(fullCache.status, "available");
  assert.deepEqual(fullCache.comparison, {
    baselineMonthlyCost: { coefficient: "33", scale: 2, currency: "USD" },
    optimizedMonthlyCost: { coefficient: "165", scale: 3, currency: "USD" },
    savingsAmount: { coefficient: "165", scale: 3, currency: "USD" },
    savingsPercent: { numerator: "50", denominator: "1", unit: "percent" },
    uncachedInputCost: { coefficient: "0", scale: 0, currency: "USD" },
    cachedReadInputCost: { coefficient: "165", scale: 3, currency: "USD" },
    cacheWriteCost: { coefficient: "0", scale: 0, currency: "USD" },
    outputCost: { coefficient: "0", scale: 0, currency: "USD" },
  });

  const zeroBoth = evaluatePromptCachingOpportunity({
    workload: groqWorkload({ monthlyInputTokens: 0, monthlyOutputTokens: 0 }),
    monthlyCachedReadInputTokens: 0,
  });
  assert.equal(zeroBoth.status, "ineligible");
  assert.equal(zeroBoth.monthlyCachedReadInputTokens, 0);
  assert.equal(zeroBoth.comparison, null);
});

test("prompt caching rejects fractional, NaN, and Infinity cached-read values", () => {
  for (const invalidCount of [1.5, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(
      promptCachingInputSchema.safeParse({
        workload: groqWorkload(),
        monthlyCachedReadInputTokens: invalidCount,
      }).success,
      false,
    );
    assert.throws(
      () =>
        evaluatePromptCachingOpportunity({
          workload: groqWorkload(),
          monthlyCachedReadInputTokens: invalidCount,
        }),
      RangeError,
    );
  }
});

test("edited-workload reconciliation prevents render crashes and clears obsolete or resolved state", () => {
  const loweredInput = reconcilePromptCachingFormState(
    groqWorkload({ monthlyInputTokens: 500_000 }),
    { monthlyCachedReadInputTokens: "800000" },
  );
  assert.deepEqual(loweredInput.value, {
    monthlyCachedReadInputTokens: "800000",
  });
  assert.equal(
    loweredInput.error,
    "Cached-read input tokens cannot exceed monthly input tokens.",
  );

  const raisedInput = reconcilePromptCachingFormState(
    groqWorkload({ monthlyInputTokens: 1_000_000 }),
    loweredInput.value,
  );
  assert.deepEqual(raisedInput, {
    value: { monthlyCachedReadInputTokens: "800000" },
    error: undefined,
  });

  const switchedToUnsupported = reconcilePromptCachingFormState(
    groqWorkload({
      provider: "google_gemini",
      modelId: "google_gemini/gemini-2.5-flash-lite",
      monthlyInputTokens: 100_000,
    }),
    { monthlyCachedReadInputTokens: "800000" },
  );
  assert.deepEqual(switchedToUnsupported, {
    value: undefined,
    error: undefined,
  });
});

test("Milestones 1 and 2 remain unaffected by Groq prompt-caching catalog metadata", () => {
  const modelOpportunities = evaluateModelCostOpportunities({
    workload: groqWorkload(),
    candidateModelIds: ["groq/gpt-oss-20b"],
  });
  assert.equal(modelOpportunities.length, 1);
  assert.equal(modelOpportunities[0].status, "available");
  assert.deepEqual(modelOpportunities[0].comparison.savingsAmount, {
    coefficient: "16",
    scale: 2,
    currency: "USD",
  });

  const committed = evaluateCommittedCapacityOpportunity({
    workload: groqWorkload({ modelId: "groq/gpt-oss-20b" }),
    eligibility: "eligible",
    eligibilityBasis: "Regression check for committed-capacity evaluation.",
  });
  assert.equal(committed.status, "available");
  assert.deepEqual(committed.comparison.savingsAmount, {
    coefficient: "34",
    scale: 3,
    currency: "USD",
  });
});

test("only the five verified unconditional models support reliable batch processing", () => {
  const supportedIds = MODEL_CATALOG.filter(supportsReliableBatchProcessing).map(
    (model) => model.id,
  );
  assert.deepEqual(supportedIds, [
    "anthropic/claude-opus-5-5",
    "anthropic/claude-sonnet-5-5",
    "google_gemini/gemini-2.5-flash-lite",
    "groq/gpt-oss-120b",
    "groq/gpt-oss-20b",
  ]);
});

test("batch processing calculates exact savings and canonical references for Anthropic, Gemini, and Groq", () => {
  const opus = evaluateBatchProcessingOpportunity({
    workload: groqWorkload({
      id: "batch-opus",
      provider: "anthropic",
      modelId: "anthropic/claude-opus-5-5",
      monthlyInputTokens: 1_500_000,
      monthlyOutputTokens: 250_000,
    }),
    eligibility: "eligible",
    eligibilityBasis: "Nightly document evaluation can tolerate 24h async processing.",
  });
  assert.equal(opus.status, "available");
  assert.deepEqual(opus.comparison, {
    baselineMonthlyCost: { coefficient: "11", scale: 0, currency: "USD" },
    optimizedMonthlyCost: { coefficient: "55", scale: 1, currency: "USD" },
    batchInputCost: { coefficient: "3", scale: 0, currency: "USD" },
    batchOutputCost: { coefficient: "25", scale: 1, currency: "USD" },
    savingsAmount: { coefficient: "55", scale: 1, currency: "USD" },
    savingsPercent: { numerator: "50", denominator: "1", unit: "percent" },
  });
  assert.equal(
    opus.explanation.asynchronousProcessingDisclaimer,
    BATCH_PROCESSING_DISCLAIMER,
  );

  const sonnet = evaluateBatchProcessingOpportunity({
    workload: groqWorkload({
      id: "batch-sonnet",
      provider: "anthropic",
      modelId: "anthropic/claude-sonnet-5-5",
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 100_000,
    }),
    eligibility: "eligible",
    eligibilityBasis: "Offline classification pipeline.",
  });
  assert.equal(sonnet.status, "available");
  assert.deepEqual(sonnet.comparison.optimizedMonthlyCost, {
    coefficient: "15",
    scale: 1,
    currency: "USD",
  });

  const gemini = evaluateBatchProcessingOpportunity({
    workload: groqWorkload({
      id: "batch-gemini",
      provider: "google_gemini",
      modelId: "google_gemini/gemini-2.5-flash-lite",
      monthlyInputTokens: 2_000_000,
      monthlyOutputTokens: 500_000,
    }),
    eligibility: "eligible",
    eligibilityBasis: "Project has prior Flash-Lite usage and 24h tolerance.",
  });
  assert.equal(gemini.status, "available");
  assert.deepEqual(gemini.comparison, {
    baselineMonthlyCost: { coefficient: "4", scale: 1, currency: "USD" },
    optimizedMonthlyCost: { coefficient: "2", scale: 1, currency: "USD" },
    batchInputCost: { coefficient: "1", scale: 1, currency: "USD" },
    batchOutputCost: { coefficient: "1", scale: 1, currency: "USD" },
    savingsAmount: { coefficient: "2", scale: 1, currency: "USD" },
    savingsPercent: { numerator: "50", denominator: "1", unit: "percent" },
  });
  assert.deepEqual(
    gemini.explanation.pricingReferences.map((ref) => ref.sourceUrl),
    [
      "https://aistudio.google.com/docs/pricing",
      "https://aistudio.google.com/docs/batch-api",
    ],
  );
  assert.ok(
    gemini.explanation.limitations.some((line) =>
      line.includes("prior usage history"),
    ),
  );

  const groq120b = evaluateBatchProcessingOpportunity({
    workload: groqWorkload({
      id: "batch-groq-120b",
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 1_000_000,
    }),
    eligibility: "eligible",
    eligibilityBasis: "Developer plan backfill tolerating 24h-7d completion.",
  });
  assert.equal(groq120b.status, "available");
  assert.deepEqual(groq120b.comparison, {
    baselineMonthlyCost: { coefficient: "104", scale: 2, currency: "USD" },
    optimizedMonthlyCost: { coefficient: "52", scale: 2, currency: "USD" },
    batchInputCost: { coefficient: "165", scale: 3, currency: "USD" },
    batchOutputCost: { coefficient: "355", scale: 3, currency: "USD" },
    savingsAmount: { coefficient: "52", scale: 2, currency: "USD" },
    savingsPercent: { numerator: "50", denominator: "1", unit: "percent" },
  });
  assert.deepEqual(
    groq120b.explanation.pricingReferences.map((ref) => ref.sourceUrl),
    [
      "https://console.groq.com/docs/model/openai/gpt-oss-120b",
      "https://console.groq.com/docs/batch",
    ],
  );
  assert.ok(
    groq120b.explanation.limitations.some((line) =>
      line.includes("openai/gpt-oss-120b"),
    ),
  );
});

test("batch processing handles input-only, output-only, and zero-token workloads accurately", () => {
  const inputOnly = evaluateBatchProcessingOpportunity({
    workload: groqWorkload({
      modelId: "groq/gpt-oss-20b",
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 0,
      monthlyRequests: 100_000,
    }),
    eligibility: "eligible",
    eligibilityBasis: "Batch input-only scoring.",
  });
  assert.equal(inputOnly.status, "available");
  assert.deepEqual(inputOnly.comparison, {
    baselineMonthlyCost: { coefficient: "17", scale: 2, currency: "USD" },
    optimizedMonthlyCost: { coefficient: "85", scale: 3, currency: "USD" },
    batchInputCost: { coefficient: "85", scale: 3, currency: "USD" },
    batchOutputCost: { coefficient: "0", scale: 0, currency: "USD" },
    savingsAmount: { coefficient: "85", scale: 3, currency: "USD" },
    savingsPercent: { numerator: "50", denominator: "1", unit: "percent" },
  });

  const outputOnly = evaluateBatchProcessingOpportunity({
    workload: groqWorkload({
      modelId: "groq/gpt-oss-20b",
      monthlyInputTokens: 0,
      monthlyOutputTokens: 1_000_000,
    }),
    eligibility: "eligible",
    eligibilityBasis: "Batch output-only generation.",
  });
  assert.equal(outputOnly.status, "available");
  assert.deepEqual(
    sumExactMoney([
      outputOnly.comparison.batchInputCost,
      outputOnly.comparison.batchOutputCost,
    ]),
    outputOnly.comparison.optimizedMonthlyCost,
  );

  const zeroTokens = evaluateBatchProcessingOpportunity({
    workload: groqWorkload({
      modelId: "groq/gpt-oss-20b",
      monthlyInputTokens: 0,
      monthlyOutputTokens: 0,
    }),
    eligibility: "eligible",
    eligibilityBasis: "Inactive workload.",
  });
  assert.equal(zeroTokens.status, "ineligible");
  assert.equal(zeroTokens.eligibility, "eligible");
  assert.equal(zeroTokens.comparison, null);
});

test("batch processing keeps DeepSeek and conditional models unavailable even when marked eligible", () => {
  const unavailableWorkloads = [
    { provider: "deepseek", modelId: "deepseek/deepseek-v4-pro" },
    { provider: "deepseek", modelId: "deepseek/deepseek-flash" },
    { provider: "openai", modelId: "openai/gpt-6.3-astra" },
    { provider: "anthropic", modelId: "anthropic/claude-haiku-5-5" },
    { provider: "google_gemini", modelId: "google_gemini/gemini-3.1-pro" },
    { provider: "google_gemini", modelId: "google_gemini/gemini-3.8-flash" },
    { provider: "mistral", modelId: "mistral/mistral-large-4" },
  ];

  for (const target of unavailableWorkloads) {
    const result = evaluateBatchProcessingOpportunity({
      workload: groqWorkload(target),
      eligibility: "eligible",
      eligibilityBasis: "Async tolerance confirmed.",
    });
    assert.equal(result.status, "unavailable");
    assert.equal(result.batchSupported, false);
    assert.equal(result.comparison, null);
  }
});

test("batch processing enforces explicit eligibility, basis validation, and rejects invalid inputs", () => {
  const missingBoth = evaluateBatchProcessingOpportunity({
    workload: groqWorkload(),
  });
  assert.equal(missingBoth.status, "needs_input");
  assert.equal(missingBoth.comparison, null);

  const missingBasis = evaluateBatchProcessingOpportunity({
    workload: groqWorkload(),
    eligibility: "eligible",
  });
  assert.equal(missingBasis.status, "needs_input");

  const unknown = evaluateBatchProcessingOpportunity({
    workload: groqWorkload(),
    eligibility: "unknown",
    eligibilityBasis: "Pending team review.",
  });
  assert.equal(unknown.status, "needs_input");

  const ineligible = evaluateBatchProcessingOpportunity({
    workload: groqWorkload(),
    eligibility: "ineligible",
    eligibilityBasis: "Interactive chat requires streaming responses.",
  });
  assert.equal(ineligible.status, "ineligible");
  assert.equal(ineligible.eligibility, "ineligible");
  assert.equal(ineligible.comparison, null);

  assert.equal(
    batchProcessingInputSchema.safeParse({
      workload: groqWorkload(),
      eligibility: "eligible",
      eligibilityBasis: "   ",
    }).success,
    false,
  );
  assert.equal(
    batchProcessingInputSchema.safeParse({
      workload: groqWorkload(),
      eligibility: "automatic",
      eligibilityBasis: "Valid text.",
    }).success,
    false,
  );
  assert.equal(
    batchProcessingInputSchema.safeParse({
      workload: groqWorkload(),
      eligibility: "eligible",
      eligibilityBasis: "Valid text.",
      extraField: true,
    }).success,
    false,
  );
  for (const badCount of [-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, Number.MAX_SAFE_INTEGER + 1]) {
    assert.equal(
      batchProcessingInputSchema.safeParse({
        workload: groqWorkload({ monthlyInputTokens: badCount }),
        eligibility: "eligible",
        eligibilityBasis: "Valid text.",
      }).success,
      false,
    );
  }
});

test("batch processing evaluates workloads independently, reconciles edits, and preserves Milestones 1-3", () => {
  const first = evaluateBatchProcessingOpportunity({
    workload: groqWorkload({ id: "batch-1", monthlyInputTokens: 1_000_000 }),
    eligibility: "eligible",
    eligibilityBasis: "First batch workload.",
  });
  const second = evaluateBatchProcessingOpportunity({
    workload: groqWorkload({ id: "batch-2", monthlyInputTokens: 3_000_000 }),
    eligibility: "eligible",
    eligibilityBasis: "Second batch workload.",
  });
  assert.equal(first.status, "available");
  assert.equal(second.status, "available");
  assert.notDeepEqual(
    first.comparison.savingsAmount,
    second.comparison.savingsAmount,
  );

  const invalidEdit = reconcileBatchProcessingFormState(
    groqWorkload({ modelId: "groq/gpt-oss-120b" }),
    { eligibility: "eligible", eligibilityBasis: "   " },
  );
  assert.equal(
    invalidEdit.error,
    "Eligibility basis cannot be empty when provided.",
  );

  const validEdit = reconcileBatchProcessingFormState(
    groqWorkload({ modelId: "groq/gpt-oss-120b" }),
    { eligibility: "eligible", eligibilityBasis: "Nightly eval batch." },
  );
  assert.equal(validEdit.error, undefined);

  const switchedToUnsupported = reconcileBatchProcessingFormState(
    groqWorkload({ provider: "deepseek", modelId: "deepseek/deepseek-flash" }),
    { eligibility: "eligible", eligibilityBasis: "   " },
  );
  assert.deepEqual(switchedToUnsupported, {
    decision: undefined,
    error: undefined,
  });

  // Regression check: Milestone 3 prompt caching unaffected
  const caching = evaluatePromptCachingOpportunity({
    workload: groqWorkload({ monthlyOutputTokens: 1_000_000 }),
    monthlyCachedReadInputTokens: 500_000,
  });
  assert.equal(caching.status, "available");
  assert.deepEqual(caching.comparison.savingsAmount, {
    coefficient: "825",
    scale: 4,
    currency: "USD",
  });
});

test("intelligent routing simulates exact split savings, disclosures, and same-token-mix assumption", () => {
  const supportedIds = MODEL_CATALOG.filter(
    supportsReliableIntelligentRouting,
  ).map((model) => model.id);
  assert.deepEqual(supportedIds, [
    "anthropic/claude-opus-5-5",
    "anthropic/claude-sonnet-5-5",
    "google_gemini/gemini-2.5-flash-lite",
    "groq/gpt-oss-120b",
    "groq/gpt-oss-20b",
  ]);

  const result = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload({
      id: "route-opus-sonnet",
      provider: "anthropic",
      modelId: "anthropic/claude-opus-5-5",
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 500_000,
    }),
    eligibility: "eligible",
    eligibilityBasis: "Route 40% of single-turn FAQ traffic to Sonnet 5.5.",
    targetModelId: "anthropic/claude-sonnet-5-5",
    routedSharePercent: 40,
  });

  assert.equal(result.status, "available");
  assert.deepEqual(result.comparison, {
    baselineMonthlyCost: { coefficient: "14", scale: 0, currency: "USD" },
    optimizedMonthlyCost: { coefficient: "112", scale: 1, currency: "USD" },
    retainedPrimaryCost: { coefficient: "84", scale: 1, currency: "USD" },
    routedTargetCost: { coefficient: "28", scale: 1, currency: "USD" },
    routedSharePercent: 40,
    savingsAmount: { coefficient: "28", scale: 1, currency: "USD" },
    savingsPercent: { numerator: "20", denominator: "1", unit: "percent" },
  });
  assert.equal(
    result.explanation.routingDisclaimer,
    INTELLIGENT_ROUTING_DISCLAIMER,
  );
  assert.equal(
    result.explanation.sameTokenMixAssumption,
    INTELLIGENT_ROUTING_SAME_TOKEN_MIX_ASSUMPTION,
  );
  assert.equal(result.explanation.qualityAndSuitability, "not_validated");
  assert.deepEqual(
    sumExactMoney([
      result.comparison.retainedPrimaryCost,
      result.comparison.routedTargetCost,
    ]),
    result.comparison.optimizedMonthlyCost,
  );
});

test("intelligent routing enforces 1-99% split, marks 0% and zero-token ineligible, and rejects 100%", () => {
  const zeroPercent = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload(),
    eligibility: "eligible",
    eligibilityBasis: "Rule defined but 0% routed.",
    targetModelId: "groq/gpt-oss-20b",
    routedSharePercent: 0,
  });
  assert.equal(zeroPercent.status, "ineligible");
  assert.equal(zeroPercent.comparison, null);

  const zeroTokens = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload({ monthlyInputTokens: 0, monthlyOutputTokens: 0 }),
    eligibility: "eligible",
    eligibilityBasis: "Inactive workload.",
    targetModelId: "groq/gpt-oss-20b",
    routedSharePercent: 50,
  });
  assert.equal(zeroTokens.status, "ineligible");
  assert.equal(zeroTokens.comparison, null);

  const moreExpensiveTarget = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload({ modelId: "groq/gpt-oss-20b" }),
    eligibility: "eligible",
    eligibilityBasis: "Routing to larger model.",
    targetModelId: "groq/gpt-oss-120b",
    routedSharePercent: 25,
  });
  assert.equal(moreExpensiveTarget.status, "ineligible");
  assert.equal(moreExpensiveTarget.comparison, null);

  // 100% must be rejected by validation and form parser (covered by M1)
  assert.equal(
    intelligentRoutingInputSchema.safeParse({
      workload: groqWorkload(),
      eligibility: "eligible",
      eligibilityBasis: "Full migration.",
      targetModelId: "groq/gpt-oss-20b",
      routedSharePercent: 100,
    }).success,
    false,
  );
  assert.throws(() => parseOptionalRoutedSharePercent("100"), RangeError);
  assert.throws(() => parseOptionalRoutedSharePercent("-1"), RangeError);
  assert.throws(() => parseOptionalRoutedSharePercent("12.5"), RangeError);
  assert.equal(parseOptionalRoutedSharePercent("   "), undefined);
  assert.equal(parseOptionalRoutedSharePercent("99"), 99);
});

test("intelligent routing rejects invalid inputs, handles missing fields, and gates conditional models", () => {
  const missingInputs = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload(),
  });
  assert.equal(missingInputs.status, "needs_input");
  assert.equal(missingInputs.comparison, null);

  const unknownEligibility = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload(),
    eligibility: "unknown",
    eligibilityBasis: "Reviewing.",
    targetModelId: "groq/gpt-oss-20b",
    routedSharePercent: 25,
  });
  assert.equal(unknownEligibility.status, "needs_input");

  const ineligible = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload(),
    eligibility: "ineligible",
    eligibilityBasis: "All requests require primary model.",
    targetModelId: "groq/gpt-oss-20b",
    routedSharePercent: 25,
  });
  assert.equal(ineligible.status, "ineligible");
  assert.equal(ineligible.comparison, null);

  const conditionalPrimary = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload({
      provider: "openai",
      modelId: "openai/gpt-6.3-astra",
    }),
    eligibility: "eligible",
    eligibilityBasis: "Routing rule.",
    targetModelId: "groq/gpt-oss-20b",
    routedSharePercent: 50,
  });
  assert.equal(conditionalPrimary.status, "unavailable");
  assert.equal(conditionalPrimary.comparison, null);

  const conditionalTarget = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload(),
    eligibility: "eligible",
    eligibilityBasis: "Routing rule.",
    targetModelId: "anthropic/claude-haiku-5-5",
    routedSharePercent: 50,
  });
  assert.equal(conditionalTarget.status, "unavailable");
  assert.equal(conditionalTarget.comparison, null);

  const unknownTarget = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload(),
    eligibility: "eligible",
    eligibilityBasis: "Routing rule.",
    targetModelId: "provider/missing-model",
    routedSharePercent: 50,
  });
  assert.equal(unknownTarget.status, "unavailable");
  assert.equal(unknownTarget.comparison, null);

  assert.equal(
    intelligentRoutingInputSchema.safeParse({
      workload: groqWorkload(),
      eligibility: "eligible",
      eligibilityBasis: "   ",
      targetModelId: "groq/gpt-oss-20b",
      routedSharePercent: 50,
    }).success,
    false,
  );
  assert.equal(
    intelligentRoutingInputSchema.safeParse({
      workload: groqWorkload(),
      eligibility: "eligible",
      eligibilityBasis: "Same model.",
      targetModelId: "groq/gpt-oss-120b",
      routedSharePercent: 50,
    }).success,
    false,
  );
  for (const badShare of [-1, 1.5, 100, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(
      intelligentRoutingInputSchema.safeParse({
        workload: groqWorkload(),
        eligibility: "eligible",
        eligibilityBasis: "Valid.",
        targetModelId: "groq/gpt-oss-20b",
        routedSharePercent: badShare,
      }).success,
      false,
    );
  }
});

test("intelligent routing evaluates workloads independently, reconciles edits, and preserves M1-M4", () => {
  const first = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload({ id: "r-1", monthlyInputTokens: 1_000_000 }),
    eligibility: "eligible",
    eligibilityBasis: "First workload.",
    targetModelId: "groq/gpt-oss-20b",
    routedSharePercent: 25,
  });
  const second = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload({ id: "r-2", monthlyInputTokens: 2_000_000 }),
    eligibility: "eligible",
    eligibilityBasis: "Second workload.",
    targetModelId: "groq/gpt-oss-20b",
    routedSharePercent: 50,
  });
  assert.equal(first.status, "available");
  assert.equal(second.status, "available");
  assert.notDeepEqual(
    first.comparison.savingsAmount,
    second.comparison.savingsAmount,
  );

  // Switching primary model to match targetModelId clears targetModelId safely
  const matchedTargetEdit = reconcileIntelligentRoutingFormState(
    groqWorkload({ modelId: "groq/gpt-oss-20b" }),
    {
      eligibility: "eligible",
      eligibilityBasis: "Rule.",
      targetModelId: "groq/gpt-oss-20b",
      routedSharePercent: "40",
    },
  );
  assert.equal(matchedTargetEdit.values?.targetModelId, "");
  assert.equal(matchedTargetEdit.error, undefined);

  // Switching primary model to conditional clears routing state
  const conditionalEdit = reconcileIntelligentRoutingFormState(
    groqWorkload({ provider: "deepseek", modelId: "deepseek/deepseek-flash" }),
    {
      eligibility: "eligible",
      eligibilityBasis: "Rule.",
      targetModelId: "groq/gpt-oss-20b",
      routedSharePercent: "100",
    },
  );
  assert.deepEqual(conditionalEdit, {
    values: undefined,
    error: undefined,
  });

  // Regression protection for M1-M4
  const m1 = evaluateModelCostOpportunities({
    workload: groqWorkload(),
    candidateModelIds: ["groq/gpt-oss-20b"],
  });
  assert.equal(m1[0].status, "available");

  const m2 = evaluateCommittedCapacityOpportunity({
    workload: groqWorkload(),
    eligibility: "eligible",
    eligibilityBasis: "M2 regression.",
  });
  assert.equal(m2.status, "available");

  const m3 = evaluatePromptCachingOpportunity({
    workload: groqWorkload(),
    monthlyCachedReadInputTokens: 500_000,
  });
  assert.equal(m3.status, "available");

  const m4 = evaluateBatchProcessingOpportunity({
    workload: groqWorkload(),
    eligibility: "eligible",
    eligibilityBasis: "M4 regression.",
  });
  assert.equal(m4.status, "available");
});

test("explicitly ineligible routing returns ineligible immediately without requiring other fields", () => {
  const onlyIneligible = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload(),
    eligibility: "ineligible",
  });
  assert.equal(onlyIneligible.status, "ineligible");
  assert.equal(onlyIneligible.routingSupported, true);
  assert.equal(onlyIneligible.eligibility, "ineligible");
  assert.equal(onlyIneligible.eligibilityBasis, null);
  assert.equal(onlyIneligible.targetModelId, null);
  assert.equal(onlyIneligible.routedSharePercent, null);
  assert.equal(onlyIneligible.comparison, null);
  assert.equal(
    onlyIneligible.explanation.routingDisclaimer,
    INTELLIGENT_ROUTING_DISCLAIMER,
  );
  assert.equal(
    onlyIneligible.explanation.sameTokenMixAssumption,
    INTELLIGENT_ROUTING_SAME_TOKEN_MIX_ASSUMPTION,
  );

  const withTargetAndShare = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload(),
    eligibility: "ineligible",
    targetModelId: "groq/gpt-oss-20b",
    routedSharePercent: 40,
  });
  assert.equal(withTargetAndShare.status, "ineligible");
  assert.equal(withTargetAndShare.eligibility, "ineligible");
  assert.equal(withTargetAndShare.eligibilityBasis, null);
  assert.equal(withTargetAndShare.targetModelId, "groq/gpt-oss-20b");
  assert.equal(withTargetAndShare.routedSharePercent, 40);
  assert.equal(withTargetAndShare.comparison, null);

  const unknownOnly = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload(),
    eligibility: "unknown",
  });
  assert.equal(unknownOnly.status, "needs_input");
  assert.equal(unknownOnly.comparison, null);

  const available = evaluateIntelligentRoutingOpportunity({
    workload: groqWorkload({
      provider: "anthropic",
      modelId: "anthropic/claude-opus-5-5",
      monthlyInputTokens: 1_000_000,
      monthlyOutputTokens: 500_000,
    }),
    eligibility: "eligible",
    eligibilityBasis: "Route 40% of single-turn FAQ traffic to Sonnet 5.5.",
    targetModelId: "anthropic/claude-sonnet-5-5",
    routedSharePercent: 40,
  });
  assert.equal(available.status, "available");
  assert.deepEqual(available.comparison.savingsAmount, {
    coefficient: "28",
    scale: 1,
    currency: "USD",
  });
});

test("combined plan matches each standalone strategy alone and no-selection baseline", () => {
  const workload = groqWorkload({
    id: "combined-standalone",
    monthlyInputTokens: 1_000_000,
    monthlyOutputTokens: 1_000_000,
  });
  const modelOpps = evaluateModelCostOpportunities({
    workload,
    candidateModelIds: ["groq/gpt-oss-20b"],
  });
  const committedOpp = evaluateCommittedCapacityOpportunity({
    workload,
    eligibility: "eligible",
    eligibilityBasis: "Committed contract.",
  });
  const cachingOpp = evaluatePromptCachingOpportunity({
    workload,
    monthlyCachedReadInputTokens: 500_000,
  });
  const batchOpp = evaluateBatchProcessingOpportunity({
    workload,
    eligibility: "eligible",
    eligibilityBasis: "Async batch.",
  });
  const routingOpp = evaluateIntelligentRoutingOpportunity({
    workload,
    eligibility: "eligible",
    eligibilityBasis: "50% to 20B.",
    targetModelId: "groq/gpt-oss-20b",
    routedSharePercent: 50,
  });

  const noSelection = evaluateWorkloadCombinedPlan({
    workload,
    modelOpportunities: modelOpps,
  });
  assert.deepEqual(noSelection.baselineMonthlyCost, {
    coefficient: "104",
    scale: 2,
    currency: "USD",
  });
  assert.deepEqual(
    noSelection.projectedMonthlyCost,
    noSelection.baselineMonthlyCost,
  );
  assert.deepEqual(noSelection.savingsAmount, {
    coefficient: "0",
    scale: 0,
    currency: "USD",
  });
  assert.equal(noSelection.appliedSteps.length, 0);

  const m1Only = evaluateWorkloadCombinedPlan({
    workload,
    selection: {
      workloadId: workload.id,
      primary: { strategy: "model_cost", candidateModelId: "groq/gpt-oss-20b" },
      includeCommittedCapacity: false,
    },
    modelOpportunities: modelOpps,
  });
  assert.equal(
    compareExactMoney(
      m1Only.projectedMonthlyCost,
      modelOpps[0].comparison.optimizedMonthlyCost,
    ),
    0,
  );

  const m2Only = evaluateWorkloadCombinedPlan({
    workload,
    selection: {
      workloadId: workload.id,
      primary: null,
      includeCommittedCapacity: true,
    },
    modelOpportunities: modelOpps,
    committedCapacityOpportunity: committedOpp,
  });
  assert.equal(
    compareExactMoney(
      m2Only.projectedMonthlyCost,
      committedOpp.comparison.optimizedMonthlyCost,
    ),
    0,
  );

  const m3Only = evaluateWorkloadCombinedPlan({
    workload,
    selection: {
      workloadId: workload.id,
      primary: { strategy: "prompt_caching" },
      includeCommittedCapacity: false,
    },
    modelOpportunities: modelOpps,
    promptCachingOpportunity: cachingOpp,
  });
  assert.equal(
    compareExactMoney(
      m3Only.projectedMonthlyCost,
      cachingOpp.comparison.optimizedMonthlyCost,
    ),
    0,
  );

  const m4Only = evaluateWorkloadCombinedPlan({
    workload,
    selection: {
      workloadId: workload.id,
      primary: { strategy: "batch" },
      includeCommittedCapacity: false,
    },
    modelOpportunities: modelOpps,
    batchOpportunity: batchOpp,
  });
  assert.equal(
    compareExactMoney(
      m4Only.projectedMonthlyCost,
      batchOpp.comparison.optimizedMonthlyCost,
    ),
    0,
  );

  const m5Only = evaluateWorkloadCombinedPlan({
    workload,
    selection: {
      workloadId: workload.id,
      primary: { strategy: "intelligent_routing" },
      includeCommittedCapacity: false,
    },
    modelOpportunities: modelOpps,
    routingOpportunity: routingOpp,
  });
  assert.equal(
    compareExactMoney(
      m5Only.projectedMonthlyCost,
      routingOpp.comparison.optimizedMonthlyCost,
    ),
    0,
  );
});

test("combined plan calculates M4+M2 ($1.04 -> $0.52 -> $0.416) and M1/M3/M5+M2 sequentially", () => {
  const workload = groqWorkload({
    id: "combined-seq",
    monthlyInputTokens: 1_000_000,
    monthlyOutputTokens: 1_000_000,
  });
  const modelOpps = evaluateModelCostOpportunities({
    workload,
    candidateModelIds: ["groq/gpt-oss-20b"],
  });
  const committedOpp = evaluateCommittedCapacityOpportunity({
    workload,
    eligibility: "eligible",
    eligibilityBasis: "Committed contract.",
  });
  const cachingOpp = evaluatePromptCachingOpportunity({
    workload,
    monthlyCachedReadInputTokens: 500_000,
  });
  const batchOpp = evaluateBatchProcessingOpportunity({
    workload,
    eligibility: "eligible",
    eligibilityBasis: "Async batch.",
  });
  const routingOpp = evaluateIntelligentRoutingOpportunity({
    workload,
    eligibility: "eligible",
    eligibilityBasis: "50% to 20B.",
    targetModelId: "groq/gpt-oss-20b",
    routedSharePercent: 50,
  });

  // Exact M4 + M2: $1.04 -> $0.52 -> $0.416 (saving $0.624 = 60%, not 70%)
  const m4PlusM2 = evaluateWorkloadCombinedPlan({
    workload,
    selection: {
      workloadId: workload.id,
      primary: { strategy: "batch" },
      includeCommittedCapacity: true,
    },
    modelOpportunities: modelOpps,
    batchOpportunity: batchOpp,
    committedCapacityOpportunity: committedOpp,
  });
  assert.deepEqual(m4PlusM2.baselineMonthlyCost, {
    coefficient: "104",
    scale: 2,
    currency: "USD",
  });
  assert.deepEqual(m4PlusM2.projectedMonthlyCost, {
    coefficient: "416",
    scale: 3,
    currency: "USD",
  });
  assert.deepEqual(m4PlusM2.savingsAmount, {
    coefficient: "624",
    scale: 3,
    currency: "USD",
  });
  assert.deepEqual(m4PlusM2.savingsPercent, {
    numerator: "60",
    denominator: "1",
    unit: "percent",
  });
  assert.equal(m4PlusM2.appliedSteps.length, 2);
  assert.deepEqual(m4PlusM2.appliedSteps[0].incrementalSavings, {
    coefficient: "52",
    scale: 2,
    currency: "USD",
  });
  assert.deepEqual(m4PlusM2.appliedSteps[1].incrementalSavings, {
    coefficient: "104",
    scale: 3,
    currency: "USD",
  });
  assert.equal(
    compareExactMoney(
      sumExactMoney(m4PlusM2.appliedSteps.map((s) => s.incrementalSavings)),
      m4PlusM2.savingsAmount,
    ),
    0,
  );

  // M1 + M2, M3 + M2, M5 + M2 sequential checks + invariant
  for (const [primary, extra] of [
    [
      { strategy: "model_cost", candidateModelId: "groq/gpt-oss-20b" },
      {},
    ],
    [{ strategy: "prompt_caching" }, { promptCachingOpportunity: cachingOpp }],
    [{ strategy: "intelligent_routing" }, { routingOpportunity: routingOpp }],
  ]) {
    const plan = evaluateWorkloadCombinedPlan({
      workload,
      selection: {
        workloadId: workload.id,
        primary,
        includeCommittedCapacity: true,
      },
      modelOpportunities: modelOpps,
      committedCapacityOpportunity: committedOpp,
      ...extra,
    });
    assert.equal(plan.appliedSteps.length, 2);
    assert.equal(
      compareExactMoney(
        sumExactMoney(plan.appliedSteps.map((s) => s.incrementalSavings)),
        plan.savingsAmount,
      ),
      0,
    );
    assert.equal(
      compareExactMoney(
        plan.appliedSteps[1].costAfter,
        multiplyExactMoneyByFraction(plan.appliedSteps[0].costAfter, 80n, 100n),
      ),
      0,
    );
  }
});

test("combined plan rejects every incompatible strategy pair and non-available selections", () => {
  const incompatiblePairs = [
    ["model_cost", "intelligent_routing"],
    ["prompt_caching", "batch"],
    ["model_cost", "prompt_caching"],
    ["model_cost", "batch"],
    ["intelligent_routing", "prompt_caching"],
    ["intelligent_routing", "batch"],
    ["model_cost", "model_cost"],
  ];

  for (const pair of incompatiblePairs) {
    const result = checkStrategyCompatibility(pair);
    assert.equal(result.compatible, false);
    assert.ok(result.conflicts.length > 0);
  }

  // Compatible pairs with M2
  for (const stageA of [
    "model_cost",
    "prompt_caching",
    "batch",
    "intelligent_routing",
  ]) {
    const result = checkStrategyCompatibility([stageA, "committed_capacity"]);
    assert.equal(result.compatible, true);
  }

  // Non-available selections (needs_input, ineligible, unavailable) must never claim savings
  const workload = groqWorkload();
  const needsInputBatch = evaluateBatchProcessingOpportunity({ workload });
  const ineligibleCommitted = evaluateCommittedCapacityOpportunity({
    workload,
    eligibility: "ineligible",
    eligibilityBasis: "No contract.",
  });
  const unavailableCaching = evaluatePromptCachingOpportunity({
    workload: groqWorkload({
      provider: "google_gemini",
      modelId: "google_gemini/gemini-2.5-flash-lite",
    }),
    monthlyCachedReadInputTokens: 100_000,
  });

  const rejected = evaluateWorkloadCombinedPlan({
    workload,
    selection: {
      workloadId: workload.id,
      primary: { strategy: "batch" },
      includeCommittedCapacity: true,
    },
    modelOpportunities: [],
    batchOpportunity: needsInputBatch,
    committedCapacityOpportunity: ineligibleCommitted,
    promptCachingOpportunity: unavailableCaching,
  });
  assert.equal(rejected.appliedSteps.length, 0);
  assert.deepEqual(rejected.savingsAmount, {
    coefficient: "0",
    scale: 0,
    currency: "USD",
  });
  assert.equal(rejected.removedSelectionReasons.length, 2);
});

test("combined plan reconciles stale selections, aggregates portfolios with untouched & conditional workloads, and handles zero tokens", () => {
  const groqItem = groqWorkload({
    id: "p-groq",
    monthlyInputTokens: 1_000_000,
    monthlyOutputTokens: 1_000_000,
  });
  const untouchedItem = groqWorkload({
    id: "p-untouched",
    provider: "anthropic",
    modelId: "anthropic/claude-sonnet-5-5",
    monthlyInputTokens: 1_000_000,
    monthlyOutputTokens: 0,
  });
  const conditionalItem = groqWorkload({
    id: "p-conditional",
    provider: "openai",
    modelId: "openai/gpt-6.3-astra",
    monthlyInputTokens: 1_000_000,
    monthlyOutputTokens: 0,
  });
  const zeroItem = groqWorkload({
    id: "p-zero",
    monthlyInputTokens: 0,
    monthlyOutputTokens: 0,
  });

  // Stale selection reconciliation when prompt caching drops to 0 (ineligible)
  const reconciled = reconcileWorkloadPlanSelection({
    workloadId: groqItem.id,
    selection: {
      workloadId: groqItem.id,
      primary: { strategy: "prompt_caching" },
      includeCommittedCapacity: true,
    },
    modelOpportunities: [],
    promptCachingOpportunity: evaluatePromptCachingOpportunity({
      workload: groqItem,
      monthlyCachedReadInputTokens: 0,
    }),
    committedCapacityOpportunity: evaluateCommittedCapacityOpportunity({
      workload: groqItem,
      eligibility: "eligible",
      eligibilityBasis: "Active contract.",
    }),
  });
  assert.equal(reconciled.selection.primary, null);
  assert.equal(reconciled.selection.includeCommittedCapacity, true);
  assert.equal(reconciled.removedReasons.length, 1);

  const portfolio = evaluatePortfolioCombinedPlan([
    {
      workload: groqItem,
      selection: {
        workloadId: groqItem.id,
        primary: { strategy: "batch" },
        includeCommittedCapacity: true,
      },
      modelOpportunities: [],
      batchOpportunity: evaluateBatchProcessingOpportunity({
        workload: groqItem,
        eligibility: "eligible",
        eligibilityBasis: "Async batch.",
      }),
      committedCapacityOpportunity: evaluateCommittedCapacityOpportunity({
        workload: groqItem,
        eligibility: "eligible",
        eligibilityBasis: "Active contract.",
      }),
    },
    {
      workload: untouchedItem,
      modelOpportunities: [],
    },
    {
      workload: conditionalItem,
      selection: {
        workloadId: conditionalItem.id,
        primary: { strategy: "batch" },
        includeCommittedCapacity: true,
      },
      modelOpportunities: [],
      batchOpportunity: evaluateBatchProcessingOpportunity({
        workload: conditionalItem,
        eligibility: "eligible",
        eligibilityBasis: "Async batch.",
      }),
      committedCapacityOpportunity: evaluateCommittedCapacityOpportunity({
        workload: conditionalItem,
        eligibility: "eligible",
        eligibilityBasis: "Active contract.",
      }),
    },
  ]);

  // Baseline: $1.04 + $2.00 + $8.00 = $11.04
  // Projected: $0.416 + $2.00 + $8.00 = $10.416
  // Monthly savings: $0.624; Annual savings: $7.488
  assert.equal(portfolio.hasConditionalBaselineWorkloads, true);
  assert.equal(portfolio.hasUnverifiedContractStacking, true);
  assert.deepEqual(portfolio.totalBaselineMonthlyCost, {
    coefficient: "1104",
    scale: 2,
    currency: "USD",
  });
  assert.deepEqual(portfolio.totalProjectedMonthlyCost, {
    coefficient: "10416",
    scale: 3,
    currency: "USD",
  });
  assert.deepEqual(portfolio.totalMonthlySavings, {
    coefficient: "624",
    scale: 3,
    currency: "USD",
  });
  assert.deepEqual(portfolio.totalAnnualSavings, {
    coefficient: "7488",
    scale: 3,
    currency: "USD",
  });

  // Zero-token / zero-baseline case
  const zeroPortfolio = evaluatePortfolioCombinedPlan([
    { workload: zeroItem, modelOpportunities: [] },
  ]);
  assert.equal(zeroPortfolio.totalSavingsPercent, null);
  assert.equal(zeroPortfolio.workloads[0].savingsPercent, null);
});

test("persistent combined-plan reconciliation removes stale selections, preserves valid state, and disables conditional baselines", () => {
  const standardWorkload = groqWorkload({
    id: "std-1",
    monthlyInputTokens: 1_000_000,
    monthlyOutputTokens: 1_000_000,
  });
  const conditionalWorkload = groqWorkload({
    id: "cond-1",
    provider: "openai",
    modelId: "openai/gpt-6.3-astra",
    monthlyInputTokens: 1_000_000,
    monthlyOutputTokens: 0,
  });

  const validModelOpps = evaluateModelCostOpportunities({
    workload: standardWorkload,
    candidateModelIds: ["groq/gpt-oss-20b"],
  });
  const validCommitted = evaluateCommittedCapacityOpportunity({
    workload: standardWorkload,
    eligibility: "eligible",
    eligibilityBasis: "Contract covers workload.",
  });

  const validSelections = {
    [standardWorkload.id]: {
      workloadId: standardWorkload.id,
      primary: { strategy: "model_cost", candidateModelId: "groq/gpt-oss-20b" },
      includeCommittedCapacity: true,
    },
  };

  // Valid selections must not trigger unnecessary state updates
  const noOp = reconcilePortfolioPlanSelections(
    [
      {
        workload: standardWorkload,
        modelOpportunities: validModelOpps,
        committedCapacityOpportunity: validCommitted,
      },
    ],
    validSelections,
  );
  assert.equal(noOp.changed, false);
  assert.equal(noOp.nextSelections, validSelections);
  assert.deepEqual(noOp.removedReasonsByWorkload, {});

  // Conditional-baseline workload receives no applied steps and zero savings even if a selection existed
  const conditionalResult = evaluateWorkloadCombinedPlan({
    workload: conditionalWorkload,
    selection: {
      workloadId: conditionalWorkload.id,
      primary: { strategy: "batch" },
      includeCommittedCapacity: true,
    },
    modelOpportunities: [],
    batchOpportunity: evaluateBatchProcessingOpportunity({
      workload: conditionalWorkload,
      eligibility: "eligible",
      eligibilityBasis: "Async.",
    }),
    committedCapacityOpportunity: evaluateCommittedCapacityOpportunity({
      workload: conditionalWorkload,
      eligibility: "eligible",
      eligibilityBasis: "Contract.",
    }),
  });
  assert.equal(conditionalResult.hasConditionalBaseline, true);
  assert.equal(conditionalResult.appliedSteps.length, 0);
  assert.deepEqual(conditionalResult.savingsAmount, {
    coefficient: "0",
    scale: 0,
    currency: "USD",
  });

  // Stale primary (batch becomes ineligible) and stale committed-capacity (ineligible) are removed
  const staleBoth = reconcilePortfolioPlanSelections(
    [
      {
        workload: standardWorkload,
        modelOpportunities: validModelOpps,
        batchOpportunity: evaluateBatchProcessingOpportunity({
          workload: standardWorkload,
          eligibility: "ineligible",
          eligibilityBasis: "Streaming required.",
        }),
        committedCapacityOpportunity: evaluateCommittedCapacityOpportunity({
          workload: standardWorkload,
          eligibility: "ineligible",
          eligibilityBasis: "Not covered.",
        }),
      },
    ],
    {
      [standardWorkload.id]: {
        workloadId: standardWorkload.id,
        primary: { strategy: "batch" },
        includeCommittedCapacity: true,
      },
    },
  );
  assert.equal(staleBoth.changed, true);
  assert.equal(staleBoth.nextSelections[standardWorkload.id], undefined);
  assert.equal(staleBoth.removedReasonsByWorkload[standardWorkload.id]?.length, 2);

  // Stale routing / prompt caching removed while valid committed capacity is preserved
  const staleRoutingOnly = reconcilePortfolioPlanSelections(
    [
      {
        workload: standardWorkload,
        modelOpportunities: validModelOpps,
        routingOpportunity: evaluateIntelligentRoutingOpportunity({
          workload: standardWorkload,
          eligibility: "ineligible",
        }),
        committedCapacityOpportunity: validCommitted,
      },
    ],
    {
      [standardWorkload.id]: {
        workloadId: standardWorkload.id,
        primary: { strategy: "intelligent_routing" },
        includeCommittedCapacity: true,
      },
    },
  );
  assert.equal(staleRoutingOnly.changed, true);
  assert.deepEqual(staleRoutingOnly.nextSelections[standardWorkload.id], {
    workloadId: standardWorkload.id,
    primary: null,
    includeCommittedCapacity: true,
  });
  assert.equal(
    staleRoutingOnly.removedReasonsByWorkload[standardWorkload.id]?.length,
    1,
  );
});
