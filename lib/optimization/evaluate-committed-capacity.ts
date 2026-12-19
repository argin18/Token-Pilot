import {
  calculateMonthlyCostExact,
  calculateSavingsPercent,
  multiplyExactMoneyByFraction,
} from "../monthly-cost.ts";
import { getModelById, type ModelPricing } from "../pricing/models.ts";
import { committedCapacityInputSchema } from "./validation.ts";
import type {
  CommittedCapacityExplanation,
  CommittedCapacityInput,
  CommittedCapacityOpportunity,
  PricingReference,
} from "./types.ts";

export const COMMITTED_CAPACITY_DISCOUNT_DISCLOSURE =
  "Illustrative 20% committed-capacity discount based on the assignment assumption. Actual provider eligibility and contract pricing have not been verified.";

function pricingReference(model: ModelPricing): PricingReference {
  return {
    modelId: model.id,
    sourceUrl: model.sourceUrl,
    verifiedAt: model.verifiedAt,
  };
}

function explanation(
  model: ModelPricing,
  summary: string,
  limitations: readonly string[],
): CommittedCapacityExplanation {
  return {
    formulaId: "committed-capacity-assumed-20-percent",
    summary,
    assumptions: [
      "The 20% discount is an assignment assumption, not verified provider contract pricing.",
      "Monthly token totals are already monthly totals and are not multiplied by request count.",
      "Catalogued standard USD per-million-token prices are used only when their pricing scope applies.",
    ],
    limitations,
    pricingReferences: [pricingReference(model)],
    discountDisclosure: COMMITTED_CAPACITY_DISCOUNT_DISCLOSURE,
  };
}

function baseOpportunity(
  input: CommittedCapacityInput,
  model: ModelPricing,
  summary: string,
  limitations: readonly string[],
) {
  return {
    workloadId: input.workload.id,
    strategy: "committed_capacity" as const,
    currentModelId: model.id,
    currentModelName: model.name,
    eligibility: input.eligibility ?? null,
    eligibilityBasis: input.eligibilityBasis ?? null,
    explanation: explanation(model, summary, limitations),
  };
}

export function evaluateCommittedCapacityOpportunity(
  input: CommittedCapacityInput,
): CommittedCapacityOpportunity {
  const parsed = committedCapacityInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new RangeError(firstIssue?.message ?? "Invalid committed-capacity input.");
  }

  const validInput: CommittedCapacityInput = parsed.data;
  const model = getModelById(validInput.workload.modelId);
  if (!model) {
    throw new RangeError("Current model was not found in the pricing catalog.");
  }

  const missingEligibility = !validInput.eligibility;
  const missingBasis = !validInput.eligibilityBasis;
  if (missingEligibility || missingBasis || validInput.eligibility === "unknown") {
    const limitations = [
      ...(missingEligibility ? ["Committed-capacity eligibility has not been provided."] : []),
      ...(missingBasis ? ["An eligibility basis is required."] : []),
      ...(validInput.eligibility === "unknown"
        ? ["Committed-capacity eligibility is unknown."]
        : []),
    ];
    return {
      ...baseOpportunity(
        validInput,
        model,
        "Committed-capacity savings require an explicit eligibility decision and basis.",
        limitations,
      ),
      status: "needs_input",
      comparison: null,
    };
  }

  const eligibilityBasis = validInput.eligibilityBasis;
  if (!eligibilityBasis) {
    throw new RangeError("An eligibility basis is required.");
  }

  if (validInput.eligibility === "ineligible") {
    return {
      ...baseOpportunity(
        validInput,
        model,
        "This workload is explicitly marked ineligible for committed capacity.",
        ["No committed-capacity savings are calculated for an ineligible workload."],
      ),
      status: "ineligible",
      eligibility: "ineligible",
      eligibilityBasis,
      comparison: null,
    };
  }

  if (model.pricingApplicability) {
    return {
      ...baseOpportunity(
        validInput,
        model,
        "A reliable committed-capacity saving is unavailable because the baseline pricing scope is conditional.",
        [model.pricingApplicability.reason],
      ),
      status: "unavailable",
      eligibility: "eligible",
      eligibilityBasis,
      comparison: null,
    };
  }

  const baselineMonthlyCost = calculateMonthlyCostExact({
    inputTokens: validInput.workload.monthlyInputTokens,
    outputTokens: validInput.workload.monthlyOutputTokens,
    inputPricePerMillion: model.inputPricePerMillion,
    outputPricePerMillion: model.outputPricePerMillion,
  }).totalCost;
  const optimizedMonthlyCost = multiplyExactMoneyByFraction(
    baselineMonthlyCost,
    BigInt(80),
    BigInt(100),
  );
  const savingsAmount = multiplyExactMoneyByFraction(
    baselineMonthlyCost,
    BigInt(20),
    BigInt(100),
  );

  return {
    ...baseOpportunity(
      validInput,
      model,
      "Illustrative committed-capacity savings at the assignment's assumed 20% discount.",
      [],
    ),
    status: "available",
    eligibility: "eligible",
    eligibilityBasis,
    comparison: {
      baselineMonthlyCost,
      optimizedMonthlyCost,
      savingsAmount,
      savingsPercent: calculateSavingsPercent(savingsAmount, baselineMonthlyCost),
    },
  };
}
