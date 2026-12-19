import {
  calculateMonthlyCostExact,
  calculateSavingsPercent,
  compareExactMoney,
  subtractExactMoney,
} from "../monthly-cost.ts";
import {
  MODEL_CATALOG,
  getModelById,
  type ModelPricing,
} from "../pricing/models.ts";
import { optimizationInputSchema } from "./validation.ts";
import type {
  CostComparison,
  ExactMoney,
  OptimizationInput,
  OptimizationOpportunity,
  PricingReference,
} from "./types.ts";

const QUALITY_WARNING =
  "Potential cost-saving alternative only. Model quality and suitability have not been validated.";

function pricingReference(model: ModelPricing): PricingReference {
  return {
    modelId: model.id,
    sourceUrl: model.sourceUrl,
    verifiedAt: model.verifiedAt,
  };
}

function calculateModelCost(
  input: OptimizationInput["workload"],
  model: ModelPricing,
): ExactMoney {
  return calculateMonthlyCostExact({
    inputTokens: input.monthlyInputTokens,
    outputTokens: input.monthlyOutputTokens,
    inputPricePerMillion: model.inputPricePerMillion,
    outputPricePerMillion: model.outputPricePerMillion,
  }).totalCost;
}

function unavailableOpportunity(
  input: OptimizationInput,
  currentModel: ModelPricing,
  candidateModelId: string,
  candidateModel: ModelPricing | undefined,
  reason: string,
): OptimizationOpportunity {
  const currentPricingIsApplicable = !currentModel.pricingApplicability;
  const currentMonthlyCost = currentPricingIsApplicable
    ? calculateModelCost(input.workload, currentModel)
    : null;
  const references = [
    pricingReference(currentModel),
    ...(candidateModel ? [pricingReference(candidateModel)] : []),
  ];

  return {
    workloadId: input.workload.id,
    strategy: "model_cost",
    status: "unavailable",
    currentModelId: currentModel.id,
    currentModelName: currentModel.name,
    candidateModelId,
    candidateModelName: candidateModel?.name ?? null,
    currentMonthlyCost,
    candidateMonthlyCost: null,
    comparison: null,
    explanation: {
      formulaId: "standard-token-cost",
      summary: "A reliable price comparison is unavailable for this candidate.",
      assumptions: [],
      limitations: [reason, QUALITY_WARNING],
      pricingReferences: references,
      qualityAndSuitability: "not_validated",
    },
  };
}

function compareCandidate(
  input: OptimizationInput,
  currentModel: ModelPricing,
  candidateModel: ModelPricing,
): OptimizationOpportunity | null {
  if (
    currentModel.pricingApplicability ||
    candidateModel.pricingApplicability
  ) {
    const reasons = [
      currentModel.pricingApplicability?.reason,
      candidateModel.pricingApplicability?.reason,
    ].filter((reason): reason is string => Boolean(reason));

    return unavailableOpportunity(
      input,
      currentModel,
      candidateModel.id,
      candidateModel,
      reasons.join(" "),
    );
  }

  const baselineMonthlyCost = calculateModelCost(input.workload, currentModel);
  const optimizedMonthlyCost = calculateModelCost(input.workload, candidateModel);
  if (compareExactMoney(optimizedMonthlyCost, baselineMonthlyCost) >= 0) {
    return null;
  }

  const savingsAmount = subtractExactMoney(
    baselineMonthlyCost,
    optimizedMonthlyCost,
  );
  const comparison: CostComparison = {
    baselineMonthlyCost,
    optimizedMonthlyCost,
    savingsAmount,
    savingsPercent: calculateSavingsPercent(
      savingsAmount,
      baselineMonthlyCost,
    ),
  };

  return {
    workloadId: input.workload.id,
    strategy: "model_cost",
    status: "available",
    currentModelId: currentModel.id,
    currentModelName: currentModel.name,
    candidateModelId: candidateModel.id,
    candidateModelName: candidateModel.name,
    currentMonthlyCost: baselineMonthlyCost,
    candidateMonthlyCost: optimizedMonthlyCost,
    comparison,
    explanation: {
      formulaId: "standard-token-cost",
      summary: "Lower monthly cost at the supplied input/output token mix.",
      assumptions: [
        "Monthly token totals are already monthly totals and are not multiplied by request count.",
        "Catalogued standard USD per-million-token prices apply to this workload.",
      ],
      limitations: [QUALITY_WARNING],
      pricingReferences: [
        pricingReference(currentModel),
        pricingReference(candidateModel),
      ],
      qualityAndSuitability: "not_validated",
    },
  };
}

export function evaluateModelCostOpportunities(
  input: OptimizationInput,
): readonly OptimizationOpportunity[] {
  const parsed = optimizationInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new RangeError(firstIssue?.message ?? "Invalid optimization input.");
  }

  const validInput: OptimizationInput = parsed.data;
  const currentModel = getModelById(validInput.workload.modelId);
  if (!currentModel) {
    throw new RangeError("Current model was not found in the pricing catalog.");
  }

  const candidateModelIds = validInput.candidateModelIds ??
    MODEL_CATALOG.map((model) => model.id);
  const opportunities: OptimizationOpportunity[] = [];

  for (const candidateModelId of candidateModelIds) {
    if (candidateModelId === currentModel.id) {
      continue;
    }

    const candidateModel = getModelById(candidateModelId);
    if (!candidateModel) {
      opportunities.push(
        unavailableOpportunity(
          validInput,
          currentModel,
          candidateModelId,
          undefined,
          "Candidate model is not present in the pricing catalog.",
        ),
      );
      continue;
    }

    const opportunity = compareCandidate(
      validInput,
      currentModel,
      candidateModel,
    );
    if (opportunity) {
      opportunities.push(opportunity);
    }
  }

  return opportunities;
}