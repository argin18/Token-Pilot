import {
  calculateMonthlyCostExact,
  calculateSavingsPercent,
  compareExactMoney,
  multiplyExactMoneyByFraction,
  subtractExactMoney,
  sumExactMoney,
  type ExactMoney,
} from "../monthly-cost.ts";
import { getModelById } from "../pricing/models.ts";
import type { WorkloadEntry } from "../validation/workload.ts";
import { COMMITTED_CAPACITY_DISCOUNT_DISCLOSURE } from "./evaluate-committed-capacity.ts";
import {
  INTELLIGENT_ROUTING_DISCLAIMER,
  INTELLIGENT_ROUTING_SAME_TOKEN_MIX_ASSUMPTION,
} from "./evaluate-intelligent-routing.ts";
import { PROMPT_CACHING_OBSERVED_USAGE_DISCLAIMER } from "./evaluate-prompt-caching.ts";
import { BATCH_PROCESSING_DISCLAIMER } from "./evaluate-batch-processing.ts";
import type {
  AppliedOptimizationStep,
  AvailableBatchProcessingOpportunity,
  AvailableCommittedCapacityOpportunity,
  AvailableIntelligentRoutingOpportunity,
  AvailableOptimizationOpportunity,
  AvailablePromptCachingOpportunity,
  BatchProcessingOpportunity,
  CommittedCapacityOpportunity,
  IntelligentRoutingOpportunity,
  OptimizationOpportunity,
  OptimizationStrategyId,
  PortfolioCombinedPlanResult,
  PrimaryOptimizationSelection,
  PromptCachingOpportunity,
  WorkloadCombinedPlanResult,
  WorkloadPlanSelection,
} from "./types.ts";

export const COMBINED_PLAN_STACKING_DISCLOSURE =
  "Combined plan applies at most one structural/rate optimization (Stage A) followed sequentially by the assignment's illustrative 20% committed-capacity discount (Stage B) on the remaining spend. Stacking committed-capacity discounts on top of other optimizations is an unverified assignment assumption.";

export interface WorkloadCombinedPlanInput {
  workload: WorkloadEntry;
  selection?: WorkloadPlanSelection;
  removedSelectionReasons?: readonly string[];
  modelOpportunities: readonly OptimizationOpportunity[];
  promptCachingOpportunity?: PromptCachingOpportunity;
  batchOpportunity?: BatchProcessingOpportunity;
  routingOpportunity?: IntelligentRoutingOpportunity;
  committedCapacityOpportunity?: CommittedCapacityOpportunity;
}

const STRATEGY_LABELS: Record<OptimizationStrategyId, string> = {
  model_cost: "Model Cost Comparison",
  prompt_caching: "Prompt Caching",
  batch: "Batch Processing",
  intelligent_routing: "Intelligent Routing (Simulation)",
  committed_capacity: "Committed Capacity (Illustrative 20%)",
};

const STAGE_A_STRATEGIES = new Set<OptimizationStrategyId>([
  "model_cost",
  "prompt_caching",
  "batch",
  "intelligent_routing",
]);

function zeroMoney(): ExactMoney {
  return { coefficient: "0", scale: 0, currency: "USD" };
}

export function checkStrategyCompatibility(
  strategies: readonly OptimizationStrategyId[],
): { compatible: boolean; conflicts: readonly string[] } {
  const conflicts: string[] = [];
  const seen = new Set<OptimizationStrategyId>();
  const stageASelected: OptimizationStrategyId[] = [];

  for (const strategy of strategies) {
    if (seen.has(strategy)) {
      conflicts.push(
        `${STRATEGY_LABELS[strategy]} cannot be applied more than once to the same workload.`,
      );
      continue;
    }
    seen.add(strategy);

    if (STAGE_A_STRATEGIES.has(strategy)) {
      stageASelected.push(strategy);
    }
  }

  if (stageASelected.length > 1) {
    const names = stageASelected.map((id) => STRATEGY_LABELS[id]).join(" and ");
    conflicts.push(
      `Incompatible Stage A strategies selected (${names}). At most one of Model Cost Comparison, Prompt Caching, Batch Processing, or Intelligent Routing may be applied per workload.`,
    );
  }

  return {
    compatible: conflicts.length === 0,
    conflicts,
  };
}

function findAvailableModelOpportunity(
  modelOpportunities: readonly OptimizationOpportunity[],
  candidateModelId: string,
): AvailableOptimizationOpportunity | null {
  const match = modelOpportunities.find(
    (opportunity) => opportunity.candidateModelId === candidateModelId,
  );
  return match?.status === "available" ? match : null;
}

function formatRemovalReason(
  label: string,
  status: string | undefined,
  detail?: string,
): string {
  const statusText = status ? `status is '${status}'` : "is no longer available";
  return detail
    ? `Removed ${label} from the combined plan because its ${statusText} (${detail}).`
    : `Removed ${label} from the combined plan because its ${statusText}.`;
}

export function reconcileWorkloadPlanSelection(input: {
  workloadId: string;
  selection: WorkloadPlanSelection | undefined;
  modelOpportunities: readonly OptimizationOpportunity[];
  promptCachingOpportunity?: PromptCachingOpportunity;
  batchOpportunity?: BatchProcessingOpportunity;
  routingOpportunity?: IntelligentRoutingOpportunity;
  committedCapacityOpportunity?: CommittedCapacityOpportunity;
}): {
  selection: WorkloadPlanSelection;
  removedReasons: readonly string[];
} {
  const current = input.selection ?? {
    workloadId: input.workloadId,
    primary: null,
    includeCommittedCapacity: false,
  };

  const removedReasons: string[] = [];
  let nextPrimary: PrimaryOptimizationSelection | null = current.primary;

  if (current.primary) {
    if (current.primary.strategy === "model_cost") {
      const candidateId = current.primary.candidateModelId;
      const match = input.modelOpportunities.find(
        (item) => item.candidateModelId === candidateId,
      );
      if (match?.status !== "available") {
        nextPrimary = null;
        removedReasons.push(
          formatRemovalReason(
            `${STRATEGY_LABELS.model_cost} (${match?.candidateModelName ?? candidateId})`,
            match?.status,
            match?.explanation.limitations[0],
          ),
        );
      }
    } else if (current.primary.strategy === "prompt_caching") {
      const opp = input.promptCachingOpportunity;
      if (opp?.status !== "available") {
        nextPrimary = null;
        removedReasons.push(
          formatRemovalReason(
            STRATEGY_LABELS.prompt_caching,
            opp?.status,
            opp?.explanation.limitations[0],
          ),
        );
      }
    } else if (current.primary.strategy === "batch") {
      const opp = input.batchOpportunity;
      if (opp?.status !== "available") {
        nextPrimary = null;
        removedReasons.push(
          formatRemovalReason(
            STRATEGY_LABELS.batch,
            opp?.status,
            opp?.explanation.limitations[0],
          ),
        );
      }
    } else if (current.primary.strategy === "intelligent_routing") {
      const opp = input.routingOpportunity;
      if (opp?.status !== "available") {
        nextPrimary = null;
        removedReasons.push(
          formatRemovalReason(
            STRATEGY_LABELS.intelligent_routing,
            opp?.status,
            opp?.explanation.limitations[0],
          ),
        );
      }
    }
  }

  let nextIncludeCommittedCapacity = current.includeCommittedCapacity;
  if (current.includeCommittedCapacity) {
    const opp = input.committedCapacityOpportunity;
    if (opp?.status !== "available") {
      nextIncludeCommittedCapacity = false;
      removedReasons.push(
        formatRemovalReason(
          STRATEGY_LABELS.committed_capacity,
          opp?.status,
          opp?.explanation.limitations[0],
        ),
      );
    }
  }

  return {
    selection: {
      workloadId: input.workloadId,
      primary: nextPrimary,
      includeCommittedCapacity: nextIncludeCommittedCapacity,
    },
    removedReasons,
  };
}

function selectionsEqual(
  left: WorkloadPlanSelection | undefined,
  right: WorkloadPlanSelection,
): boolean {
  if (!left) {
    return right.primary === null && !right.includeCommittedCapacity;
  }

  if (left.includeCommittedCapacity !== right.includeCommittedCapacity) {
    return false;
  }

  if (left.primary === null && right.primary === null) {
    return true;
  }

  if (left.primary === null || right.primary === null) {
    return false;
  }

  if (left.primary.strategy !== right.primary.strategy) {
    return false;
  }

  if (
    left.primary.strategy === "model_cost" &&
    right.primary.strategy === "model_cost"
  ) {
    return left.primary.candidateModelId === right.primary.candidateModelId;
  }

  return true;
}

export function reconcilePortfolioPlanSelections(
  items: readonly WorkloadCombinedPlanInput[],
  currentSelections: Readonly<Record<string, WorkloadPlanSelection>>,
): {
  changed: boolean;
  nextSelections: Record<string, WorkloadPlanSelection>;
  removedReasonsByWorkload: Record<string, readonly string[]>;
} {
  let changed = false;
  const nextSelections: Record<string, WorkloadPlanSelection> = {};
  const removedReasonsByWorkload: Record<string, readonly string[]> = {};

  for (const item of items) {
    const workloadId = item.workload.id;
    const existing = currentSelections[workloadId];
    if (!existing) {
      continue;
    }

    const reconciled = reconcileWorkloadPlanSelection({
      workloadId,
      selection: existing,
      modelOpportunities: item.modelOpportunities,
      promptCachingOpportunity: item.promptCachingOpportunity,
      batchOpportunity: item.batchOpportunity,
      routingOpportunity: item.routingOpportunity,
      committedCapacityOpportunity: item.committedCapacityOpportunity,
    });

    if (!selectionsEqual(existing, reconciled.selection)) {
      changed = true;
      if (
        reconciled.selection.primary !== null ||
        reconciled.selection.includeCommittedCapacity
      ) {
        nextSelections[workloadId] = reconciled.selection;
      }
      if (reconciled.removedReasons.length > 0) {
        removedReasonsByWorkload[workloadId] = reconciled.removedReasons;
      }
    } else {
      nextSelections[workloadId] = existing;
    }
  }

  return {
    changed,
    nextSelections: changed
      ? nextSelections
      : (currentSelections as Record<string, WorkloadPlanSelection>),
    removedReasonsByWorkload,
  };
}

function buildStageAStep(
  baselineMonthlyCost: ExactMoney,
  primary: PrimaryOptimizationSelection,
  input: WorkloadCombinedPlanInput,
): AppliedOptimizationStep | null {
  if (primary.strategy === "model_cost") {
    const opp = findAvailableModelOpportunity(
      input.modelOpportunities,
      primary.candidateModelId,
    );
    if (!opp) {
      return null;
    }

    const costAfter = opp.comparison.optimizedMonthlyCost;
    return {
      strategy: "model_cost",
      label: `${STRATEGY_LABELS.model_cost}: ${opp.candidateModelName}`,
      costBefore: baselineMonthlyCost,
      costAfter,
      incrementalSavings: subtractExactMoney(baselineMonthlyCost, costAfter),
      pricingReferences: opp.explanation.pricingReferences,
      disclosures: [...opp.explanation.limitations],
    };
  }

  if (primary.strategy === "prompt_caching") {
    const opp: AvailablePromptCachingOpportunity | undefined =
      input.promptCachingOpportunity?.status === "available"
        ? input.promptCachingOpportunity
        : undefined;
    if (!opp) {
      return null;
    }

    const costAfter = opp.comparison.optimizedMonthlyCost;
    return {
      strategy: "prompt_caching",
      label: STRATEGY_LABELS.prompt_caching,
      costBefore: baselineMonthlyCost,
      costAfter,
      incrementalSavings: subtractExactMoney(baselineMonthlyCost, costAfter),
      pricingReferences: opp.explanation.pricingReferences,
      disclosures: [
        PROMPT_CACHING_OBSERVED_USAGE_DISCLAIMER,
        ...opp.explanation.limitations,
      ],
    };
  }

  if (primary.strategy === "batch") {
    const opp: AvailableBatchProcessingOpportunity | undefined =
      input.batchOpportunity?.status === "available"
        ? input.batchOpportunity
        : undefined;
    if (!opp) {
      return null;
    }

    const costAfter = opp.comparison.optimizedMonthlyCost;
    return {
      strategy: "batch",
      label: STRATEGY_LABELS.batch,
      costBefore: baselineMonthlyCost,
      costAfter,
      incrementalSavings: subtractExactMoney(baselineMonthlyCost, costAfter),
      pricingReferences: opp.explanation.pricingReferences,
      disclosures: [
        BATCH_PROCESSING_DISCLAIMER,
        ...opp.explanation.limitations,
      ],
    };
  }

  const opp: AvailableIntelligentRoutingOpportunity | undefined =
    input.routingOpportunity?.status === "available"
      ? input.routingOpportunity
      : undefined;
  if (!opp) {
    return null;
  }

  const costAfter = opp.comparison.optimizedMonthlyCost;
  return {
    strategy: "intelligent_routing",
    label: `${STRATEGY_LABELS.intelligent_routing}: ${opp.routedSharePercent}% to ${opp.targetModelName}`,
    costBefore: baselineMonthlyCost,
    costAfter,
    incrementalSavings: subtractExactMoney(baselineMonthlyCost, costAfter),
    pricingReferences: opp.explanation.pricingReferences,
    disclosures: [
      INTELLIGENT_ROUTING_DISCLAIMER,
      INTELLIGENT_ROUTING_SAME_TOKEN_MIX_ASSUMPTION,
      ...opp.explanation.limitations,
    ],
  };
}

export function evaluateWorkloadCombinedPlan(
  input: WorkloadCombinedPlanInput,
): WorkloadCombinedPlanResult {
  const model = getModelById(input.workload.modelId);
  if (!model) {
    throw new RangeError("Current model was not found in the pricing catalog.");
  }

  const baselineMonthlyCost = calculateMonthlyCostExact({
    inputTokens: input.workload.monthlyInputTokens,
    outputTokens: input.workload.monthlyOutputTokens,
    inputPricePerMillion: model.inputPricePerMillion,
    outputPricePerMillion: model.outputPricePerMillion,
  }).totalCost;

  const hasConditionalBaseline = Boolean(model.pricingApplicability);
  const reconciled = reconcileWorkloadPlanSelection({
    workloadId: input.workload.id,
    selection: input.selection,
    modelOpportunities: input.modelOpportunities,
    promptCachingOpportunity: input.promptCachingOpportunity,
    batchOpportunity: input.batchOpportunity,
    routingOpportunity: input.routingOpportunity,
    committedCapacityOpportunity: input.committedCapacityOpportunity,
  });

  const selectedStrategies: OptimizationStrategyId[] = [
    ...(reconciled.selection.primary
      ? [reconciled.selection.primary.strategy]
      : []),
    ...(reconciled.selection.includeCommittedCapacity
      ? (["committed_capacity"] as const)
      : []),
  ];
  const compatibility = checkStrategyCompatibility(selectedStrategies);
  const removedSelectionReasons = Array.from(
    new Set([
      ...(input.removedSelectionReasons ?? []),
      ...reconciled.removedReasons,
    ]),
  );

  const appliedSteps: AppliedOptimizationStep[] = [];
  let runningCost = baselineMonthlyCost;

  if (!hasConditionalBaseline && compatibility.compatible) {
    if (reconciled.selection.primary) {
      const stageAStep = buildStageAStep(
        baselineMonthlyCost,
        reconciled.selection.primary,
        input,
      );
      if (stageAStep) {
        appliedSteps.push(stageAStep);
        runningCost = stageAStep.costAfter;
      }
    }

    if (reconciled.selection.includeCommittedCapacity) {
      const committedOpp: AvailableCommittedCapacityOpportunity | undefined =
        input.committedCapacityOpportunity?.status === "available"
          ? input.committedCapacityOpportunity
          : undefined;
      if (committedOpp) {
        const costAfter = multiplyExactMoneyByFraction(
          runningCost,
          BigInt(80),
          BigInt(100),
        );
        const incrementalSavings = subtractExactMoney(runningCost, costAfter);
        appliedSteps.push({
          strategy: "committed_capacity",
          label: STRATEGY_LABELS.committed_capacity,
          costBefore: runningCost,
          costAfter,
          incrementalSavings,
          pricingReferences: committedOpp.explanation.pricingReferences,
          disclosures: [
            COMMITTED_CAPACITY_DISCOUNT_DISCLOSURE,
            ...(appliedSteps.length > 0
              ? [COMBINED_PLAN_STACKING_DISCLOSURE]
              : []),
          ],
        });
        runningCost = costAfter;
      }
    }
  }

  const projectedMonthlyCost = runningCost;
  const savingsAmount = subtractExactMoney(
    baselineMonthlyCost,
    projectedMonthlyCost,
  );
  const summedIncrementalSavings = sumExactMoney(
    appliedSteps.map((step) => step.incrementalSavings),
  );

  if (compareExactMoney(summedIncrementalSavings, savingsAmount) !== 0) {
    throw new Error(
      "Combined optimization invariant failed: incremental savings do not reconcile to total savings.",
    );
  }

  const assumptions: string[] = [
    "Combined spend is computed sequentially (Stage A structural/rate optimization, then Stage B 20% committed capacity on remaining spend), never by adding standalone savings.",
    ...appliedSteps.flatMap((step) => step.disclosures),
  ];

  const limitations: string[] = [
    ...(hasConditionalBaseline && model.pricingApplicability
      ? [
          `Conditional baseline estimate: ${model.pricingApplicability.reason} No verified savings are claimed.`,
        ]
      : []),
    ...compatibility.conflicts,
    ...removedSelectionReasons,
  ];

  return {
    workloadId: input.workload.id,
    currentModelId: model.id,
    currentModelName: model.name,
    hasConditionalBaseline,
    baselineStatus: hasConditionalBaseline ? "conditional" : "standard",
    baselineMonthlyCost,
    projectedMonthlyCost,
    savingsAmount,
    savingsPercent: calculateSavingsPercent(savingsAmount, baselineMonthlyCost),
    appliedSteps,
    conflicts: compatibility.conflicts,
    removedSelectionReasons,
    assumptions: Array.from(new Set(assumptions)),
    limitations: Array.from(new Set(limitations)),
  };
}

export function evaluatePortfolioCombinedPlan(
  items: readonly WorkloadCombinedPlanInput[],
): PortfolioCombinedPlanResult {
  const workloads = items.map(evaluateWorkloadCombinedPlan);

  const totalBaselineMonthlyCost =
    workloads.length > 0
      ? sumExactMoney(workloads.map((item) => item.baselineMonthlyCost))
      : zeroMoney();
  const totalProjectedMonthlyCost =
    workloads.length > 0
      ? sumExactMoney(workloads.map((item) => item.projectedMonthlyCost))
      : zeroMoney();
  const totalMonthlySavings = subtractExactMoney(
    totalBaselineMonthlyCost,
    totalProjectedMonthlyCost,
  );
  const totalAnnualSavings = multiplyExactMoneyByFraction(
    totalMonthlySavings,
    BigInt(12),
    BigInt(1),
  );
  const totalSavingsPercent = calculateSavingsPercent(
    totalMonthlySavings,
    totalBaselineMonthlyCost,
  );

  const hasConditionalBaselineWorkloads = workloads.some(
    (item) => item.hasConditionalBaseline,
  );
  const hasUnverifiedContractStacking = workloads.some(
    (item) =>
      item.appliedSteps.length > 1 &&
      item.appliedSteps.some((step) => step.strategy === "committed_capacity"),
  );

  const assumptions = [
    "Portfolio totals include every added workload (including workloads with no selected optimizations) so savings percentages reflect total portfolio spend.",
    "Each workload applies at most one Stage A strategy and optionally Stage B (illustrative 20% committed capacity) sequentially on remaining spend.",
  ];

  const limitations = [
    ...(hasConditionalBaselineWorkloads
      ? [
          "One or more workloads use conditional catalog baseline pricing; those baselines are estimated at standard rates and claim $0 verified savings.",
        ]
      : []),
    ...(hasUnverifiedContractStacking
      ? [COMBINED_PLAN_STACKING_DISCLOSURE]
      : []),
  ];

  return {
    workloads,
    totalBaselineMonthlyCost,
    totalProjectedMonthlyCost,
    totalMonthlySavings,
    totalAnnualSavings,
    totalSavingsPercent,
    hasConditionalBaselineWorkloads,
    hasUnverifiedContractStacking,
    assumptions,
    limitations,
  };
}
