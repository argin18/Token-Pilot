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
  | "intelligent_routing"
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

export interface PromptCachingInput {
  workload: WorkloadEntry;
  monthlyCachedReadInputTokens?: number;
}

export type PromptCachingFormValues = {
  monthlyCachedReadInputTokens: string;
};

export interface PromptCachingCostComparison extends CostComparison {
  uncachedInputCost: ExactMoney;
  cachedReadInputCost: ExactMoney;
  cacheWriteCost: ExactMoney;
  outputCost: ExactMoney;
}

export interface PromptCachingExplanation {
  formulaId: "prompt-caching-token-cost";
  summary: string;
  assumptions: readonly string[];
  limitations: readonly string[];
  pricingReferences: readonly PricingReference[];
  observedUsageDisclaimer: string;
}

interface PromptCachingOpportunityBase {
  workloadId: string;
  strategy: "prompt_caching";
  currentModelId: string;
  currentModelName: string;
  cacheReadInputSupported: boolean;
  explanation: PromptCachingExplanation;
}

export interface AvailablePromptCachingOpportunity
  extends PromptCachingOpportunityBase {
  status: "available";
  monthlyCachedReadInputTokens: number;
  comparison: PromptCachingCostComparison;
}

export interface UnavailablePromptCachingOpportunity
  extends PromptCachingOpportunityBase {
  status: "unavailable";
  comparison: null;
}

export interface IneligiblePromptCachingOpportunity
  extends PromptCachingOpportunityBase {
  status: "ineligible";
  monthlyCachedReadInputTokens: number;
  comparison: null;
}

export interface NeedsInputPromptCachingOpportunity
  extends PromptCachingOpportunityBase {
  status: "needs_input";
  comparison: null;
}

export type PromptCachingOpportunity =
  | AvailablePromptCachingOpportunity
  | UnavailablePromptCachingOpportunity
  | IneligiblePromptCachingOpportunity
  | NeedsInputPromptCachingOpportunity;

export type BatchProcessingEligibility =
  | "eligible"
  | "ineligible"
  | "unknown";

export interface BatchProcessingInput {
  workload: WorkloadEntry;
  eligibility?: BatchProcessingEligibility;
  eligibilityBasis?: string;
}

export type BatchProcessingFormValues = {
  eligibility: "" | BatchProcessingEligibility;
  eligibilityBasis: string;
};

export interface BatchProcessingCostComparison extends CostComparison {
  batchInputCost: ExactMoney;
  batchOutputCost: ExactMoney;
}

export interface BatchProcessingExplanation {
  formulaId: "batch-processing-token-cost";
  summary: string;
  assumptions: readonly string[];
  limitations: readonly string[];
  pricingReferences: readonly PricingReference[];
  asynchronousProcessingDisclaimer: string;
}

interface BatchProcessingOpportunityBase {
  workloadId: string;
  strategy: "batch";
  currentModelId: string;
  currentModelName: string;
  batchSupported: boolean;
  eligibility: BatchProcessingEligibility | null;
  eligibilityBasis: string | null;
  explanation: BatchProcessingExplanation;
}

export interface AvailableBatchProcessingOpportunity
  extends BatchProcessingOpportunityBase {
  status: "available";
  batchSupported: true;
  eligibility: "eligible";
  eligibilityBasis: string;
  comparison: BatchProcessingCostComparison;
}

export interface UnavailableBatchProcessingOpportunity
  extends BatchProcessingOpportunityBase {
  status: "unavailable";
  batchSupported: false;
  comparison: null;
}

export interface IneligibleBatchProcessingOpportunity
  extends BatchProcessingOpportunityBase {
  status: "ineligible";
  batchSupported: true;
  eligibility: "eligible" | "ineligible";
  eligibilityBasis: string;
  comparison: null;
}

export interface NeedsInputBatchProcessingOpportunity
  extends BatchProcessingOpportunityBase {
  status: "needs_input";
  batchSupported: true;
  comparison: null;
}

export type BatchProcessingOpportunity =
  | AvailableBatchProcessingOpportunity
  | UnavailableBatchProcessingOpportunity
  | IneligibleBatchProcessingOpportunity
  | NeedsInputBatchProcessingOpportunity;

export type IntelligentRoutingEligibility =
  | "eligible"
  | "ineligible"
  | "unknown";

export interface IntelligentRoutingInput {
  workload: WorkloadEntry;
  eligibility?: IntelligentRoutingEligibility;
  eligibilityBasis?: string;
  targetModelId?: string;
  routedSharePercent?: number;
}

export type IntelligentRoutingFormValues = {
  eligibility: "" | IntelligentRoutingEligibility;
  eligibilityBasis: string;
  targetModelId: string;
  routedSharePercent: string;
};

export interface IntelligentRoutingCostComparison extends CostComparison {
  retainedPrimaryCost: ExactMoney;
  routedTargetCost: ExactMoney;
  routedSharePercent: number;
}

export interface IntelligentRoutingExplanation {
  formulaId: "intelligent-routing-split-cost";
  summary: string;
  assumptions: readonly string[];
  limitations: readonly string[];
  pricingReferences: readonly PricingReference[];
  qualityAndSuitability: "not_validated";
  sameTokenMixAssumption: string;
  routingDisclaimer: string;
}

interface IntelligentRoutingOpportunityBase {
  workloadId: string;
  strategy: "intelligent_routing";
  currentModelId: string;
  currentModelName: string;
  targetModelId: string | null;
  targetModelName: string | null;
  routingSupported: boolean;
  routedSharePercent: number | null;
  eligibility: IntelligentRoutingEligibility | null;
  eligibilityBasis: string | null;
  explanation: IntelligentRoutingExplanation;
}

export interface AvailableIntelligentRoutingOpportunity
  extends IntelligentRoutingOpportunityBase {
  status: "available";
  routingSupported: true;
  targetModelId: string;
  targetModelName: string;
  routedSharePercent: number;
  eligibility: "eligible";
  eligibilityBasis: string;
  comparison: IntelligentRoutingCostComparison;
}

export interface UnavailableIntelligentRoutingOpportunity
  extends IntelligentRoutingOpportunityBase {
  status: "unavailable";
  routingSupported: false;
  comparison: null;
}

export interface IneligibleIntelligentRoutingOpportunity
  extends IntelligentRoutingOpportunityBase {
  status: "ineligible";
  routingSupported: true;
  eligibility: "eligible" | "ineligible";
  eligibilityBasis: string | null;
  comparison: null;
}

export interface NeedsInputIntelligentRoutingOpportunity
  extends IntelligentRoutingOpportunityBase {
  status: "needs_input";
  routingSupported: true;
  comparison: null;
}

export type IntelligentRoutingOpportunity =
  | AvailableIntelligentRoutingOpportunity
  | UnavailableIntelligentRoutingOpportunity
  | IneligibleIntelligentRoutingOpportunity
  | NeedsInputIntelligentRoutingOpportunity;

export type PrimaryOptimizationSelection =
  | { strategy: "model_cost"; candidateModelId: string }
  | { strategy: "prompt_caching" }
  | { strategy: "batch" }
  | { strategy: "intelligent_routing" };

export interface WorkloadPlanSelection {
  workloadId: string;
  primary: PrimaryOptimizationSelection | null;
  includeCommittedCapacity: boolean;
}

export interface AppliedOptimizationStep {
  strategy: OptimizationStrategyId;
  label: string;
  costBefore: ExactMoney;
  costAfter: ExactMoney;
  incrementalSavings: ExactMoney;
  pricingReferences: readonly PricingReference[];
  disclosures: readonly string[];
}

export interface WorkloadCombinedPlanResult {
  workloadId: string;
  currentModelId: string;
  currentModelName: string;
  hasConditionalBaseline: boolean;
  baselineStatus: "standard" | "conditional";
  baselineMonthlyCost: ExactMoney;
  projectedMonthlyCost: ExactMoney;
  savingsAmount: ExactMoney;
  savingsPercent: ExactRatio | null;
  appliedSteps: readonly AppliedOptimizationStep[];
  conflicts: readonly string[];
  removedSelectionReasons: readonly string[];
  assumptions: readonly string[];
  limitations: readonly string[];
}

export interface PortfolioCombinedPlanResult {
  workloads: readonly WorkloadCombinedPlanResult[];
  totalBaselineMonthlyCost: ExactMoney;
  totalProjectedMonthlyCost: ExactMoney;
  totalMonthlySavings: ExactMoney;
  totalAnnualSavings: ExactMoney;
  totalSavingsPercent: ExactRatio | null;
  hasConditionalBaselineWorkloads: boolean;
  hasUnverifiedContractStacking: boolean;
  assumptions: readonly string[];
  limitations: readonly string[];
}
