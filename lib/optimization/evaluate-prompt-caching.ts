import {
  calculateMonthlyCostExact,
  calculateSavingsPercent,
  compareExactMoney,
  subtractExactMoney,
  sumExactMoney,
  type ExactMoney,
} from "../monthly-cost.ts";
import { getModelById, type ModelPricing } from "../pricing/models.ts";
import { promptCachingInputSchema } from "./validation.ts";
import type {
  PricingReference,
  PromptCachingExplanation,
  PromptCachingInput,
  PromptCachingOpportunity,
} from "./types.ts";

const STRICT_NON_NEGATIVE_INTEGER_PATTERN = /^\+?\d+$/;

export const PROMPT_CACHING_OBSERVED_USAGE_DISCLAIMER =
  "Estimated savings based on provider-reported cached-input token usage. Future cache-hit volume is not guaranteed.";

export function parseOptionalCachedReadInput(value: string): number | undefined {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }
  if (!STRICT_NON_NEGATIVE_INTEGER_PATTERN.test(trimmed)) {
    throw new RangeError(
      "Cached-read input tokens must be a whole, non-negative safe integer.",
    );
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new RangeError(
      "Cached-read input tokens must be a whole, non-negative safe integer.",
    );
  }

  return parsed;
}

function zeroMoney(): ExactMoney {
  return { coefficient: "0", scale: 0, currency: "USD" };
}

function pricingReferences(model: ModelPricing): readonly PricingReference[] {
  return [
    {
      modelId: model.id,
      sourceUrl: model.sourceUrl,
      verifiedAt: model.verifiedAt,
    },
    ...(model.promptCaching
      ? [{
          modelId: model.id,
          sourceUrl: model.promptCaching.sourceUrl,
          verifiedAt: model.promptCaching.verifiedAt,
        }]
      : []),
  ];
}

function explanation(
  model: ModelPricing,
  summary: string,
  limitations: readonly string[],
): PromptCachingExplanation {
  return {
    formulaId: "prompt-caching-token-cost",
    summary,
    assumptions: [
      "Only the user-supplied provider-reported cached-read input tokens receive cached-input pricing.",
      "Uncached input and output tokens retain the catalogued standard rates.",
      "No cache-write cost is included because the verified Groq cache policy has no additional cache-write charge.",
    ],
    limitations,
    pricingReferences: pricingReferences(model),
    observedUsageDisclaimer: PROMPT_CACHING_OBSERVED_USAGE_DISCLAIMER,
  };
}

export function supportsReliablePromptCaching(
  model: ModelPricing,
): model is ModelPricing & {
  cachedInputPricePerMillion: number;
  promptCaching: NonNullable<ModelPricing["promptCaching"]>;
} {
  return Boolean(
    model.supportsCaching &&
      model.promptCaching &&
      model.cachedInputPricePerMillion !== null &&
      !model.pricingApplicability,
  );
}

function baseOpportunity(
  input: PromptCachingInput,
  model: ModelPricing,
  cacheReadInputSupported: boolean,
  summary: string,
  limitations: readonly string[],
) {
  return {
    workloadId: input.workload.id,
    strategy: "prompt_caching" as const,
    currentModelId: model.id,
    currentModelName: model.name,
    cacheReadInputSupported,
    explanation: explanation(model, summary, limitations),
  };
}

function lineCost(tokens: number, pricePerMillion: number): ExactMoney {
  return calculateMonthlyCostExact({
    inputTokens: tokens,
    outputTokens: 0,
    inputPricePerMillion: pricePerMillion,
    outputPricePerMillion: 0,
  }).totalCost;
}

export function evaluatePromptCachingOpportunity(
  input: PromptCachingInput,
): PromptCachingOpportunity {
  const parsed = promptCachingInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new RangeError(firstIssue?.message ?? "Invalid prompt-caching input.");
  }

  const validInput: PromptCachingInput = parsed.data;
  const model = getModelById(validInput.workload.modelId);
  if (!model) {
    throw new RangeError("Current model was not found in the pricing catalog.");
  }

  if (!supportsReliablePromptCaching(model)) {
    const reason = model.pricingApplicability?.reason ??
      (model.cachedInputPricePerMillion === null
        ? "A verified cached-input price is not available for this model."
        : model.supportsCaching
          ? "The catalog lacks verified prompt-caching policy details required for a reliable calculation."
          : "This model is not documented as supporting prompt caching.");
    return {
      ...baseOpportunity(
        validInput,
        model,
        false,
        "A reliable prompt-caching estimate is unavailable for this workload.",
        [reason],
      ),
      status: "unavailable",
      comparison: null,
    };
  }

  if (validInput.monthlyCachedReadInputTokens === undefined) {
    return {
      ...baseOpportunity(
        validInput,
        model,
        true,
        "Provider-reported cached-read input token usage is required to estimate prompt-caching savings.",
        [],
      ),
      status: "needs_input",
      comparison: null,
    };
  }

  if (validInput.monthlyCachedReadInputTokens === 0) {
    return {
      ...baseOpportunity(
        validInput,
        model,
        true,
        "No prompt-caching savings opportunity was reported for this workload.",
        ["Provider-reported cached-read input token usage is zero."],
      ),
      status: "ineligible",
      monthlyCachedReadInputTokens: 0,
      comparison: null,
    };
  }

  const cachedReadTokens = validInput.monthlyCachedReadInputTokens;
  const uncachedInputTokens = Number(
    BigInt(validInput.workload.monthlyInputTokens) - BigInt(cachedReadTokens),
  );
  const baselineMonthlyCost = calculateMonthlyCostExact({
    inputTokens: validInput.workload.monthlyInputTokens,
    outputTokens: validInput.workload.monthlyOutputTokens,
    inputPricePerMillion: model.inputPricePerMillion,
    outputPricePerMillion: model.outputPricePerMillion,
  }).totalCost;
  const uncachedInputCost = lineCost(
    uncachedInputTokens,
    model.inputPricePerMillion,
  );
  const cachedReadInputCost = lineCost(
    cachedReadTokens,
    model.cachedInputPricePerMillion,
  );
  const outputCost = lineCost(
    validInput.workload.monthlyOutputTokens,
    model.outputPricePerMillion,
  );
  const cacheWriteCost = zeroMoney();
  const optimizedMonthlyCost = sumExactMoney([
    uncachedInputCost,
    cachedReadInputCost,
    cacheWriteCost,
    outputCost,
  ]);

  if (compareExactMoney(optimizedMonthlyCost, baselineMonthlyCost) >= 0) {
    return {
      ...baseOpportunity(
        validInput,
        model,
        true,
        "No lower prompt-caching cost was calculated for this workload.",
        [],
      ),
      status: "ineligible",
      monthlyCachedReadInputTokens: cachedReadTokens,
      comparison: null,
    };
  }

  const savingsAmount = subtractExactMoney(
    baselineMonthlyCost,
    optimizedMonthlyCost,
  );
  return {
    ...baseOpportunity(
      validInput,
      model,
      true,
      "Estimated savings from provider-reported cached-read input token usage.",
      [
        "Future cache-hit volume depends on provider cache behavior and is not guaranteed.",
        ...model.promptCaching.requirements,
      ],
    ),
    status: "available",
    monthlyCachedReadInputTokens: cachedReadTokens,
    comparison: {
      baselineMonthlyCost,
      optimizedMonthlyCost,
      savingsAmount,
      savingsPercent: calculateSavingsPercent(savingsAmount, baselineMonthlyCost),
      uncachedInputCost,
      cachedReadInputCost,
      cacheWriteCost,
      outputCost,
    },
  };
}

export function reconcilePromptCachingFormState(
  workload: PromptCachingInput["workload"],
  currentValue: { monthlyCachedReadInputTokens: string } | undefined,
): {
  value: { monthlyCachedReadInputTokens: string } | undefined;
  error: string | undefined;
} {
  const model = getModelById(workload.modelId);
  if (!model || !supportsReliablePromptCaching(model)) {
    return { value: undefined, error: undefined };
  }

  if (!currentValue || currentValue.monthlyCachedReadInputTokens.trim() === "") {
    return { value: currentValue, error: undefined };
  }

  try {
    evaluatePromptCachingOpportunity({
      workload,
      monthlyCachedReadInputTokens: parseOptionalCachedReadInput(
        currentValue.monthlyCachedReadInputTokens,
      ),
    });
    return { value: currentValue, error: undefined };
  } catch (error) {
    if (error instanceof RangeError) {
      return { value: currentValue, error: error.message };
    }

    throw error;
  }
}
