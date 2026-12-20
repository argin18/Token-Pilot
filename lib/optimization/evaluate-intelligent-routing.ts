import {
  calculateMonthlyCostExact,
  calculateSavingsPercent,
  compareExactMoney,
  multiplyExactMoneyByFraction,
  subtractExactMoney,
  sumExactMoney,
} from "../monthly-cost.ts";
import { getModelById, type ModelPricing } from "../pricing/models.ts";
import { intelligentRoutingInputSchema } from "./validation.ts";
import type {
  IntelligentRoutingExplanation,
  IntelligentRoutingFormValues,
  IntelligentRoutingInput,
  IntelligentRoutingOpportunity,
  PricingReference,
} from "./types.ts";

const STRICT_NON_NEGATIVE_INTEGER_PATTERN = /^\+?\d+$/;

export const INTELLIGENT_ROUTING_DISCLAIMER =
  "Deterministic routing cost simulation based on user-defined rules and traffic splits. TokenPilot does not execute live traffic routing or integrate with your production routing infrastructure.";

export const INTELLIGENT_ROUTING_SAME_TOKEN_MIX_ASSUMPTION =
  "Assumes routed traffic has the same average input/output token ratio as the original workload. Actual savings may differ when routed requests have different token sizes.";

export function parseOptionalRoutedSharePercent(
  value: string,
): number | undefined {
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    return undefined;
  }

  if (!STRICT_NON_NEGATIVE_INTEGER_PATTERN.test(trimmed)) {
    throw new RangeError(
      "Routed traffic share must be a whole integer between 0 and 99 (use Model Cost Comparison for 100% model migration).",
    );
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0 || parsed > 99) {
    throw new RangeError(
      "Routed traffic share must be a whole integer between 0 and 99 (use Model Cost Comparison for 100% model migration).",
    );
  }

  return parsed;
}

export function supportsReliableIntelligentRouting(model: ModelPricing): boolean {
  return !model.pricingApplicability;
}

function pricingReferences(
  currentModel: ModelPricing,
  targetModel?: ModelPricing,
): readonly PricingReference[] {
  return [
    {
      modelId: currentModel.id,
      sourceUrl: currentModel.sourceUrl,
      verifiedAt: currentModel.verifiedAt,
    },
    ...(targetModel && targetModel.id !== currentModel.id
      ? [
          {
            modelId: targetModel.id,
            sourceUrl: targetModel.sourceUrl,
            verifiedAt: targetModel.verifiedAt,
          },
        ]
      : []),
  ];
}

function explanation(
  currentModel: ModelPricing,
  targetModel: ModelPricing | undefined,
  summary: string,
  limitations: readonly string[],
): IntelligentRoutingExplanation {
  return {
    formulaId: "intelligent-routing-split-cost",
    summary,
    assumptions: [
      "Deterministic routing cost simulation based on user-defined rules and traffic splits (1% to 99%); full 100% model migration is evaluated in Model Cost Comparison.",
      INTELLIGENT_ROUTING_SAME_TOKEN_MIX_ASSUMPTION,
      "Evaluated independently against the workload's standard baseline spend; do not add directly to M1–M4 savings.",
    ],
    limitations,
    pricingReferences: pricingReferences(currentModel, targetModel),
    qualityAndSuitability: "not_validated",
    sameTokenMixAssumption: INTELLIGENT_ROUTING_SAME_TOKEN_MIX_ASSUMPTION,
    routingDisclaimer: INTELLIGENT_ROUTING_DISCLAIMER,
  };
}

function baseOpportunity<T extends boolean>(
  input: IntelligentRoutingInput,
  currentModel: ModelPricing,
  targetModel: ModelPricing | undefined,
  routingSupported: T,
  summary: string,
  limitations: readonly string[],
) {
  return {
    workloadId: input.workload.id,
    strategy: "intelligent_routing" as const,
    currentModelId: currentModel.id,
    currentModelName: currentModel.name,
    targetModelId: input.targetModelId ?? null,
    targetModelName: targetModel?.name ?? null,
    routingSupported,
    routedSharePercent: input.routedSharePercent ?? null,
    eligibility: input.eligibility ?? null,
    eligibilityBasis: input.eligibilityBasis ?? null,
    explanation: explanation(currentModel, targetModel, summary, limitations),
  };
}

export function evaluateIntelligentRoutingOpportunity(
  input: IntelligentRoutingInput,
): IntelligentRoutingOpportunity {
  const parsed = intelligentRoutingInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new RangeError(
      firstIssue?.message ?? "Invalid intelligent-routing input.",
    );
  }

  const validInput: IntelligentRoutingInput = parsed.data;
  const currentModel = getModelById(validInput.workload.modelId);
  if (!currentModel) {
    throw new RangeError("Current model was not found in the pricing catalog.");
  }

  const targetModel = validInput.targetModelId
    ? getModelById(validInput.targetModelId)
    : undefined;

  if (!supportsReliableIntelligentRouting(currentModel)) {
    return {
      ...baseOpportunity(
        validInput,
        currentModel,
        targetModel,
        false,
        "A reliable intelligent-routing simulation is unavailable for this workload.",
        [
          currentModel.pricingApplicability?.reason ??
            "Conditional baseline pricing prevents a reliable routing simulation.",
        ],
      ),
      status: "unavailable",
      comparison: null,
    };
  }

  if (validInput.eligibility === "ineligible") {
    return {
      ...baseOpportunity(
        validInput,
        currentModel,
        targetModel,
        true,
        "This workload is explicitly marked ineligible for intelligent routing.",
        [
          "No intelligent-routing savings are simulated for an ineligible workload.",
        ],
      ),
      status: "ineligible",
      eligibility: "ineligible",
      eligibilityBasis: validInput.eligibilityBasis ?? null,
      comparison: null,
    };
  }

  if (validInput.targetModelId && !targetModel) {
    return {
      ...baseOpportunity(
        validInput,
        currentModel,
        undefined,
        false,
        "A reliable intelligent-routing simulation is unavailable for the selected target model.",
        ["Selected target model is not present in the pricing catalog."],
      ),
      status: "unavailable",
      comparison: null,
    };
  }

  if (targetModel && !supportsReliableIntelligentRouting(targetModel)) {
    return {
      ...baseOpportunity(
        validInput,
        currentModel,
        targetModel,
        false,
        "A reliable intelligent-routing simulation is unavailable for the selected target model.",
        [
          targetModel.pricingApplicability?.reason ??
            "Conditional target model pricing prevents a reliable routing simulation.",
        ],
      ),
      status: "unavailable",
      comparison: null,
    };
  }

  const missingEligibility = !validInput.eligibility;
  const missingBasis = !validInput.eligibilityBasis;
  const missingTarget = !validInput.targetModelId;
  const missingShare = validInput.routedSharePercent === undefined;

  if (
    missingEligibility ||
    missingBasis ||
    missingTarget ||
    missingShare ||
    validInput.eligibility === "unknown"
  ) {
    const limitations = [
      ...(missingEligibility
        ? ["Routing eligibility has not been provided."]
        : []),
      ...(validInput.eligibility === "unknown"
        ? ["Routing eligibility is unknown."]
        : []),
      ...(missingTarget ? ["Select a target model for routed traffic."] : []),
      ...(missingShare
        ? ["Enter a routed traffic share between 1% and 99%."]
        : []),
      ...(missingBasis ? ["A routing rule or eligibility basis is required."] : []),
    ];

    return {
      ...baseOpportunity(
        validInput,
        currentModel,
        targetModel,
        true,
        "Intelligent-routing cost simulation requires explicit eligibility, a target model, a 1%–99% traffic share, and a routing rule basis.",
        limitations,
      ),
      status: "needs_input",
      comparison: null,
    };
  }

  const eligibilityBasis = validInput.eligibilityBasis;
  const routedSharePercent = validInput.routedSharePercent;
  if (!eligibilityBasis || routedSharePercent === undefined || !targetModel) {
    throw new RangeError("Complete routing inputs are required.");
  }

  if (routedSharePercent === 0) {
    return {
      ...baseOpportunity(
        validInput,
        currentModel,
        targetModel,
        true,
        "A 0% routed traffic share produces no intelligent-routing savings.",
        [
          "Routed traffic share is 0%; enter 1% to 99% to simulate routing savings.",
        ],
      ),
      status: "ineligible",
      eligibility: "eligible",
      eligibilityBasis,
      comparison: null,
    };
  }

  if (
    validInput.workload.monthlyInputTokens === 0 &&
    validInput.workload.monthlyOutputTokens === 0
  ) {
    return {
      ...baseOpportunity(
        validInput,
        currentModel,
        targetModel,
        true,
        "Zero monthly token usage has no intelligent-routing savings opportunity.",
        [
          "Zero monthly token usage has no intelligent-routing savings opportunity.",
        ],
      ),
      status: "ineligible",
      eligibility: "eligible",
      eligibilityBasis,
      comparison: null,
    };
  }

  const baselineMonthlyCost = calculateMonthlyCostExact({
    inputTokens: validInput.workload.monthlyInputTokens,
    outputTokens: validInput.workload.monthlyOutputTokens,
    inputPricePerMillion: currentModel.inputPricePerMillion,
    outputPricePerMillion: currentModel.outputPricePerMillion,
  }).totalCost;

  const fullTargetCost = calculateMonthlyCostExact({
    inputTokens: validInput.workload.monthlyInputTokens,
    outputTokens: validInput.workload.monthlyOutputTokens,
    inputPricePerMillion: targetModel.inputPricePerMillion,
    outputPricePerMillion: targetModel.outputPricePerMillion,
  }).totalCost;

  const retainedPrimaryCost = multiplyExactMoneyByFraction(
    baselineMonthlyCost,
    BigInt(100 - routedSharePercent),
    BigInt(100),
  );
  const routedTargetCost = multiplyExactMoneyByFraction(
    fullTargetCost,
    BigInt(routedSharePercent),
    BigInt(100),
  );
  const optimizedMonthlyCost = sumExactMoney([
    retainedPrimaryCost,
    routedTargetCost,
  ]);

  if (compareExactMoney(optimizedMonthlyCost, baselineMonthlyCost) >= 0) {
    return {
      ...baseOpportunity(
        validInput,
        currentModel,
        targetModel,
        true,
        "Selected target model does not reduce monthly spend at this workload's token mix.",
        [
          "The simulated routed cost is equal to or higher than the current baseline cost.",
        ],
      ),
      status: "ineligible",
      eligibility: "eligible",
      eligibilityBasis,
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
      currentModel,
      targetModel,
      true,
      `Simulated monthly savings when routing ${routedSharePercent}% of traffic to ${targetModel.name}.`,
      [
        INTELLIGENT_ROUTING_SAME_TOKEN_MIX_ASSUMPTION,
        "Model quality and task suitability for routed traffic have not been validated.",
        "Simulated independently against baseline spend; do not add directly to M1–M4 savings.",
      ],
    ),
    status: "available",
    routingSupported: true,
    targetModelId: targetModel.id,
    targetModelName: targetModel.name,
    routedSharePercent,
    eligibility: "eligible",
    eligibilityBasis,
    comparison: {
      baselineMonthlyCost,
      optimizedMonthlyCost,
      retainedPrimaryCost,
      routedTargetCost,
      routedSharePercent,
      savingsAmount,
      savingsPercent: calculateSavingsPercent(savingsAmount, baselineMonthlyCost),
    },
  };
}

export function reconcileIntelligentRoutingFormState(
  workload: IntelligentRoutingInput["workload"],
  currentValues: IntelligentRoutingFormValues | undefined,
): {
  values: IntelligentRoutingFormValues | undefined;
  error: string | undefined;
} {
  const model = getModelById(workload.modelId);
  if (!model || !supportsReliableIntelligentRouting(model)) {
    return { values: undefined, error: undefined };
  }

  if (!currentValues) {
    return { values: undefined, error: undefined };
  }

  const nextValues: IntelligentRoutingFormValues =
    currentValues.targetModelId === workload.modelId
      ? { ...currentValues, targetModelId: "" }
      : currentValues;

  try {
    evaluateIntelligentRoutingOpportunity({
      workload,
      eligibility: nextValues.eligibility || undefined,
      eligibilityBasis:
        nextValues.eligibilityBasis === ""
          ? undefined
          : nextValues.eligibilityBasis,
      targetModelId:
        nextValues.targetModelId === "" ? undefined : nextValues.targetModelId,
      routedSharePercent: parseOptionalRoutedSharePercent(
        nextValues.routedSharePercent,
      ),
    });
    return { values: nextValues, error: undefined };
  } catch (error) {
    if (error instanceof RangeError) {
      return { values: nextValues, error: error.message };
    }

    throw error;
  }
}
