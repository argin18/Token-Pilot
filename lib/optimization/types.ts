import type {
  ExactMoney,
  ExactRatio,
} from "../monthly-cost.ts";
import type { WorkloadEntry } from "../validation/workload.ts";

export type OptimizationStatus =
  | "available"
  | "unavailable"
  | "ineligible"
  | "needs_input";

export type OptimizationStrategyId =
  | "model_cost"
  | "prompt_caching"
  | "batch"
  | "committed_capacity";

export type { ExactMoney, ExactRatio };

export interface OptimizationInput {
  workload: WorkloadEntry;
  candidateModelIds?: readonly string[];
}

export interface CostComparison {
  baselineMonthlyCost: ExactMoney;
  optimizedMonthlyCost: ExactMoney;
  savingsAmount: ExactMoney;
  savingsPercent: ExactRatio | null;
}

export interface PricingReference {
  modelId: string;
  sourceUrl: string;
  verifiedAt: string;
}

export interface OptimizationExplanation {
  formulaId: string;
  summary: string;
  assumptions: readonly string[];
  limitations: readonly string[];
  pricingReferences: readonly PricingReference[];
  qualityAndSuitability: "not_validated";
}

interface OptimizationOpportunityBase {
  workloadId: string;
  strategy: "model_cost";
  currentModelId: string;
  currentModelName: string;
  candidateModelId: string;
  candidateModelName: string | null;
  explanation: OptimizationExplanation;
}

export interface AvailableOptimizationOpportunity
  extends OptimizationOpportunityBase {
  status: "available";
  currentMonthlyCost: ExactMoney;
  candidateMonthlyCost: ExactMoney;
  comparison: CostComparison;
}

export interface UnavailableOptimizationOpportunity
  extends OptimizationOpportunityBase {
  status: "unavailable";
  currentMonthlyCost: ExactMoney | null;
  candidateMonthlyCost: null;
  comparison: null;
}

export type OptimizationOpportunity =
  | AvailableOptimizationOpportunity
  | UnavailableOptimizationOpportunity;