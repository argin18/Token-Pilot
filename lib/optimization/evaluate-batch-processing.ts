import {
  calculateMonthlyCostExact,
  calculateSavingsPercent,
  compareExactMoney,
  subtractExactMoney,
} from "../monthly-cost.ts";
import { getModelById, type ModelPricing } from "../pricing/models.ts";
import { batchProcessingInputSchema } from "./validation.ts";
import type {
  BatchProcessingExplanation,
  BatchProcessingFormValues,
  BatchProcessingInput,
  BatchProcessingOpportunity,
  PricingReference,
} from "./types.ts";

export const BATCH_PROCESSING_DISCLAIMER =
  "Estimated savings assume 100% of this workload's represented monthly tokens can move to asynchronous batch processing within provider completion windows and payload limits. Real-time streaming and synchronous latency SLAs are not supported.";

function pricingReferences(model: ModelPricing): readonly PricingReference[] {
  if (!model.batchProcessing) {
    return [
      {
        modelId: model.id,
        sourceUrl: model.sourceUrl,
        verifiedAt: model.verifiedAt,
      },
    ];
  }

  const references: PricingReference[] = [
    {
      modelId: model.id,
      sourceUrl: model.batchProcessing.pricingSourceUrl,
      verifiedAt: model.batchProcessing.verifiedAt,
    },
  ];
  if (
    model.batchProcessing.sourceUrl !== model.batchProcessing.pricingSourceUrl
  ) {
    references.push({
      modelId: model.id,
      sourceUrl: model.batchProcessing.sourceUrl,
      verifiedAt: model.batchProcessing.verifiedAt,
    });
  }

  return references;
}

function explanation(
  model: ModelPricing,
  summary: string,
  limitations: readonly string[],
): BatchProcessingExplanation {
  return {
    formulaId: "batch-processing-token-cost",
    summary,
    assumptions: [
      "The batch eligibility decision applies to 100% of this workload's represented monthly input and output token totals.",
      "Explicit catalogued batch input and output USD per-million-token rates are applied separately without predicting cache hits.",
      "Monthly token totals are already monthly totals and are not multiplied by request count.",
    ],
    limitations,
    pricingReferences: pricingReferences(model),
    asynchronousProcessingDisclaimer: BATCH_PROCESSING_DISCLAIMER,
  };
}

export function supportsReliableBatchProcessing(
  model: ModelPricing,
): model is ModelPricing & {
  batchProcessing: NonNullable<ModelPricing["batchProcessing"]>;
} {
  return Boolean(
    model.supportsBatch &&
      model.batchProcessing &&
      !model.pricingApplicability,
  );
}

function baseOpportunity<T extends boolean>(
  input: BatchProcessingInput,
  model: ModelPricing,
  batchSupported: T,
  summary: string,
  limitations: readonly string[],
) {
  return {
    workloadId: input.workload.id,
    strategy: "batch" as const,
    currentModelId: model.id,
    currentModelName: model.name,
    batchSupported,
    eligibility: input.eligibility ?? null,
    eligibilityBasis: input.eligibilityBasis ?? null,
    explanation: explanation(model, summary, limitations),
  };
}

export function evaluateBatchProcessingOpportunity(
  input: BatchProcessingInput,
): BatchProcessingOpportunity {
  const parsed = batchProcessingInputSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new RangeError(
      firstIssue?.message ?? "Invalid batch-processing input.",
    );
  }

  const validInput: BatchProcessingInput = parsed.data;
  const model = getModelById(validInput.workload.modelId);
  if (!model) {
    throw new RangeError("Current model was not found in the pricing catalog.");
  }

  if (!supportsReliableBatchProcessing(model)) {
    const reason = model.pricingApplicability?.reason ??
      (model.supportsBatch
        ? "Verified Batch API pricing metadata is not available for this model."
        : "This model does not offer an asynchronous Batch API (time-of-day off-peak discounts are not batch processing).");
    return {
      ...baseOpportunity(
        validInput,
        model,
        false,
        "A reliable batch-processing estimate is unavailable for this workload.",
        [reason],
      ),
      status: "unavailable",
      comparison: null,
    };
  }

  const missingEligibility = !validInput.eligibility;
  const missingBasis = !validInput.eligibilityBasis;
  if (
    missingEligibility ||
    missingBasis ||
    validInput.eligibility === "unknown"
  ) {
    const limitations = [
      ...(missingEligibility
        ? ["Batch-processing eligibility has not been provided."]
        : []),
      ...(missingBasis ? ["An eligibility basis is required."] : []),
      ...(validInput.eligibility === "unknown"
        ? ["Batch-processing eligibility is unknown."]
        : []),
    ];
    return {
      ...baseOpportunity(
        validInput,
        model,
        true,
        "Batch-processing savings require confirming that 100% of this workload tolerates asynchronous processing and providing an eligibility basis.",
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
        true,
        "This workload is explicitly marked ineligible for asynchronous batch processing.",
        [
          "No batch-processing savings are calculated for an ineligible workload.",
        ],
      ),
      status: "ineligible",
      eligibility: "ineligible",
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
        model,
        true,
        "Zero monthly token usage has no batch-processing savings opportunity.",
        ["Zero monthly token usage has no batch-processing savings opportunity."],
      ),
      status: "ineligible",
      eligibility: "eligible",
      eligibilityBasis,
      comparison: null,
    };
  }

  const baseline = calculateMonthlyCostExact({
    inputTokens: validInput.workload.monthlyInputTokens,
    outputTokens: validInput.workload.monthlyOutputTokens,
    inputPricePerMillion: model.inputPricePerMillion,
    outputPricePerMillion: model.outputPricePerMillion,
  });
  const batch = calculateMonthlyCostExact({
    inputTokens: validInput.workload.monthlyInputTokens,
    outputTokens: validInput.workload.monthlyOutputTokens,
    inputPricePerMillion: model.batchProcessing.inputPricePerMillion,
    outputPricePerMillion: model.batchProcessing.outputPricePerMillion,
  });

  if (compareExactMoney(batch.totalCost, baseline.totalCost) >= 0) {
    return {
      ...baseOpportunity(
        validInput,
        model,
        true,
        "No lower batch-processing cost was calculated for this workload.",
        ["Batch rates do not reduce monthly spend for this workload."],
      ),
      status: "ineligible",
      eligibility: "eligible",
      eligibilityBasis,
      comparison: null,
    };
  }

  const savingsAmount = subtractExactMoney(baseline.totalCost, batch.totalCost);

  return {
    ...baseOpportunity(
      validInput,
      model,
      true,
      "Estimated savings assuming 100% of this workload can run via the provider's asynchronous Batch API.",
      [
        `Expected turnaround window: ${model.batchProcessing.completionWindow}.`,
        ...model.batchProcessing.requirements,
      ],
    ),
    status: "available",
    eligibility: "eligible",
    eligibilityBasis,
    comparison: {
      baselineMonthlyCost: baseline.totalCost,
      optimizedMonthlyCost: batch.totalCost,
      batchInputCost: batch.inputCost,
      batchOutputCost: batch.outputCost,
      savingsAmount,
      savingsPercent: calculateSavingsPercent(savingsAmount, baseline.totalCost),
    },
  };
}

export function reconcileBatchProcessingFormState(
  workload: BatchProcessingInput["workload"],
  currentDecision: BatchProcessingFormValues | undefined,
): {
  decision: BatchProcessingFormValues | undefined;
  error: string | undefined;
} {
  const model = getModelById(workload.modelId);
  if (!model || !supportsReliableBatchProcessing(model)) {
    return { decision: undefined, error: undefined };
  }

  if (!currentDecision) {
    return { decision: undefined, error: undefined };
  }

  try {
    evaluateBatchProcessingOpportunity({
      workload,
      eligibility: currentDecision.eligibility || undefined,
      eligibilityBasis:
        currentDecision.eligibilityBasis === ""
          ? undefined
          : currentDecision.eligibilityBasis,
    });
    return { decision: currentDecision, error: undefined };
  } catch (error) {
    if (error instanceof RangeError) {
      return { decision: currentDecision, error: error.message };
    }

    throw error;
  }
}
