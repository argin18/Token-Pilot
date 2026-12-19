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

export type CommittedCapacityEligibility =
  | "eligible"
  | "ineligible"
  | "unknown";

export interface CommittedCapacityInput {
  workload: WorkloadEntry;
  eligibility?: CommittedCapacityEligibility;
  eligibilityBasis?: string;
}

export type CommittedCapacityFormValues = {
  eligibility: "" | CommittedCapacityEligibility;
  eligibilityBasis: string;
};

export interface CommittedCapacityExplanation {
  formulaId: "committed-capacity-assumed-20-percent";
  summary: string;
  assumptions: readonly string[];
  limitations: readonly string[];
  pricingReferences: readonly PricingReference[];
  discountDisclosure: string;
}

interface CommittedCapacityOpportunityBase {
  workloadId: string;
  strategy: "committed_capacity";
  currentModelId: string;
  currentModelName: string;
  eligibility: CommittedCapacityEligibility | null;
  eligibilityBasis: string | null;
  explanation: CommittedCapacityExplanation;
}

export interface AvailableCommittedCapacityOpportunity
  extends CommittedCapacityOpportunityBase {
  status: "available";
  eligibility: "eligible";
  eligibilityBasis: string;
  comparison: CostComparison;
}

export interface UnavailableCommittedCapacityOpportunity
  extends CommittedCapacityOpportunityBase {
  status: "unavailable";
  eligibility: "eligible";
  eligibilityBasis: string;
  comparison: null;
}

export interface IneligibleCommittedCapacityOpportunity
  extends CommittedCapacityOpportunityBase {
  status: "ineligible";
  eligibility: "ineligible";
  eligibilityBasis: string;
  comparison: null;
}

export interface NeedsInputCommittedCapacityOpportunity
  extends CommittedCapacityOpportunityBase {
  status: "needs_input";
  comparison: null;
}

export type CommittedCapacityOpportunity =
  | AvailableCommittedCapacityOpportunity
  | UnavailableCommittedCapacityOpportunity
  | IneligibleCommittedCapacityOpportunity
  | NeedsInputCommittedCapacityOpportunity;
