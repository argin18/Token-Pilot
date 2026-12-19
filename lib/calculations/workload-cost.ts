import {
  calculateMonthlyCost,
  sumMonthlyCostBreakdowns,
  type MonthlyCostBreakdown,
} from "../monthly-cost.ts";
import { getModelById, type ModelPricing } from "../pricing/models.ts";
import {
  workloadEntrySchema,
  workloadListSchema,
  type WorkloadEntry,
} from "../validation/workload.ts";

export type WorkloadCostItem = {
  entry: WorkloadEntry;
  model: ModelPricing;
  breakdown: MonthlyCostBreakdown;
  avgInputTokensPerRequest: number | null;
  avgOutputTokensPerRequest: number | null;
};

export type PortfolioCostSummary = {
  items: WorkloadCostItem[];
  totalInputTokens: number;
  totalOutputTokens: number;
  totalRequests: number;
  totalInputCost: number;
  totalOutputCost: number;
  totalMonthlyCost: number;
};

function computeAveragePerRequest(
  monthlyTokens: number,
  monthlyRequests: number,
): number | null {
  if (monthlyRequests === 0) {
    return null;
  }

  return monthlyTokens / monthlyRequests;
}

export function calculateWorkloadCost(entry: WorkloadEntry): WorkloadCostItem {
  const parsed = workloadEntrySchema.safeParse(entry);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new RangeError(firstIssue?.message ?? "Invalid workload entry.");
  }

  const validEntry = parsed.data;
  const model = getModelById(validEntry.modelId);
  if (!model) {
    throw new RangeError("Selected model was not found in the pricing catalog.");
  }

  // Monthly token totals are already monthly; monthlyRequests is metadata only
  // and must never multiply monthly token totals.
  const breakdown = calculateMonthlyCost({
    inputTokens: validEntry.monthlyInputTokens,
    outputTokens: validEntry.monthlyOutputTokens,
    inputPricePerMillion: model.inputPricePerMillion,
    outputPricePerMillion: model.outputPricePerMillion,
  });

  return {
    entry: validEntry,
    model,
    breakdown,
    avgInputTokensPerRequest: computeAveragePerRequest(
      validEntry.monthlyInputTokens,
      validEntry.monthlyRequests,
    ),
    avgOutputTokensPerRequest: computeAveragePerRequest(
      validEntry.monthlyOutputTokens,
      validEntry.monthlyRequests,
    ),
  };
}

export function calculatePortfolioCost(
  entries: readonly WorkloadEntry[],
): PortfolioCostSummary {
  const parsed = workloadListSchema.safeParse(entries);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new RangeError(firstIssue?.message ?? "Invalid workload list.");
  }

  const items = parsed.data.map(calculateWorkloadCost);
  const totals = sumMonthlyCostBreakdowns(items.map((item) => item.breakdown));

  let totalInputTokens = 0;
  let totalOutputTokens = 0;
  let totalRequests = 0;

  for (const item of items) {
    totalInputTokens += item.entry.monthlyInputTokens;
    totalOutputTokens += item.entry.monthlyOutputTokens;
    totalRequests += item.entry.monthlyRequests;
  }

  if (
    ![totalInputTokens, totalOutputTokens, totalRequests].every(
      Number.isSafeInteger,
    )
  ) {
    throw new RangeError(
      "Aggregated token or request totals exceed safe integer bounds.",
    );
  }

  return {
    items,
    totalInputTokens,
    totalOutputTokens,
    totalRequests,
    totalInputCost: totals.inputCost,
    totalOutputCost: totals.outputCost,
    totalMonthlyCost: totals.totalCost,
  };
}
