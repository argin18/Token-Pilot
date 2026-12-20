"use client";

import type { WorkloadCostItem } from "../lib/calculations/workload-cost.ts";
import { COMBINED_PLAN_STACKING_DISCLOSURE } from "../lib/optimization/evaluate-combined-plan.ts";
import { formatExactMoney } from "../lib/optimization/format-money.ts";
import type {
  AvailableOptimizationOpportunity,
  BatchProcessingOpportunity,
  CommittedCapacityOpportunity,
  ExactRatio,
  IntelligentRoutingOpportunity,
  OptimizationOpportunity,
  PortfolioCombinedPlanResult,
  PrimaryOptimizationSelection,
  PromptCachingOpportunity,
  WorkloadPlanSelection,
} from "../lib/optimization/types.ts";

type CombinedOptimizationPlanProps = {
  items: readonly WorkloadCostItem[];
  portfolioPlan: PortfolioCombinedPlanResult;
  selections: Readonly<Record<string, WorkloadPlanSelection>>;
  modelOpportunitiesByWorkload: Readonly<
    Record<string, readonly OptimizationOpportunity[]>
  >;
  promptCachingByWorkload: Readonly<
    Record<string, PromptCachingOpportunity | undefined>
  >;
  batchByWorkload: Readonly<
    Record<string, BatchProcessingOpportunity | undefined>
  >;
  routingByWorkload: Readonly<
    Record<string, IntelligentRoutingOpportunity | undefined>
  >;
  committedCapacityByWorkload: Readonly<
    Record<string, CommittedCapacityOpportunity | undefined>
  >;
  onPrimaryChange: (
    workloadId: string,
    primary: PrimaryOptimizationSelection | null,
  ) => void;
  onCommittedCapacityToggle: (workloadId: string, checked: boolean) => void;
};

function formatExactPercent(value: ExactRatio | null): string {
  if (value === null) {
    return "Not applicable";
  }

  const numerator = BigInt(value.numerator);
  const denominator = BigInt(value.denominator);
  const hundredths =
    (numerator * BigInt(100) * BigInt(2) + denominator) /
    (denominator * BigInt(2));
  const whole = hundredths / BigInt(100);
  const fraction = hundredths % BigInt(100);

  return fraction === BigInt(0)
    ? `${whole.toString()}%`
    : `${whole.toString()}.${fraction.toString().padStart(2, "0")}%`;
}

function formatStatusReason(
  status: string | undefined,
  detail?: string,
): string {
  if (!status) {
    return "Unavailable";
  }
  return detail ? `${status}: ${detail}` : status;
}

function primaryKey(primary: PrimaryOptimizationSelection | null): string {
  if (!primary) {
    return "none";
  }
  if (primary.strategy === "model_cost") {
    return `model_cost:${primary.candidateModelId}`;
  }
  return primary.strategy;
}

export default function CombinedOptimizationPlan({
  items,
  portfolioPlan,
  selections,
  modelOpportunitiesByWorkload,
  promptCachingByWorkload,
  batchByWorkload,
  routingByWorkload,
  committedCapacityByWorkload,
  onPrimaryChange,
  onCommittedCapacityToggle,
}: CombinedOptimizationPlanProps) {
  if (items.length === 0) {
    return null;
  }

  const planByWorkloadId = new Map(
    portfolioPlan.workloads.map((result) => [result.workloadId, result]),
  );

  return (
    <section
      className="mt-7 border-t border-[#e6ebe6] pt-[22px]"
      aria-labelledby="combined-plan-title"
    >
      <p className="m-0 font-mono text-[0.68rem] font-semibold text-green">
        COMBINED OPTIMIZATION PLAN
      </p>
      <h3
        id="combined-plan-title"
        className="mt-1 mb-0 text-base font-[640] text-ink"
      >
        Selected portfolio optimization plan
      </h3>
      <p className="mt-2 mb-0 border-l-2 border-orange pl-3 text-[0.76rem] leading-[1.45] text-[#71451d]">
        {COMBINED_PLAN_STACKING_DISCLOSURE}
      </p>

      <div className="mt-4 border border-[#c2d3c4] bg-[#f5faf4] p-4">
        <dl className="m-0 grid grid-cols-2 gap-3 max-[480px]:grid-cols-1">
          <div>
            <dt className="font-mono text-[0.66rem] text-muted">
              Portfolio baseline monthly spend
              {portfolioPlan.hasConditionalBaselineWorkloads
                ? " (includes conditional estimates)"
                : ""}
            </dt>
            <dd className="mt-1 mb-0 font-mono text-[0.95rem] tabular-nums text-ink">
              {formatExactMoney(portfolioPlan.totalBaselineMonthlyCost)}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[0.66rem] text-muted">
              Projected optimized monthly spend
            </dt>
            <dd className="mt-1 mb-0 font-mono text-[0.95rem] font-semibold tabular-nums text-green">
              {formatExactMoney(portfolioPlan.totalProjectedMonthlyCost)}
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[0.66rem] text-muted">
              Potential monthly savings
            </dt>
            <dd className="mt-1 mb-0 font-mono text-[0.95rem] font-semibold tabular-nums text-green">
              {formatExactMoney(portfolioPlan.totalMonthlySavings)} (
              {formatExactPercent(portfolioPlan.totalSavingsPercent)})
            </dd>
          </div>
          <div>
            <dt className="font-mono text-[0.66rem] text-muted">
              Projected annual savings (12 months)
            </dt>
            <dd className="mt-1 mb-0 font-mono text-[0.95rem] font-semibold tabular-nums text-green">
              {formatExactMoney(portfolioPlan.totalAnnualSavings)}
            </dd>
          </div>
        </dl>

        {portfolioPlan.limitations.length > 0 ? (
          <ul className="mt-3 mb-0 grid gap-1 border-t border-[#d8e5d8] pt-3 pl-4 text-[0.74rem] leading-[1.45] text-[#71451d]">
            {portfolioPlan.limitations.map((limitation) => (
              <li key={limitation}>{limitation}</li>
            ))}
          </ul>
        ) : null}
      </div>

      <ul className="mt-4 mb-0 grid list-none gap-3 p-0">
        {items.map((item) => {
          const workloadId = item.entry.id;
          const workloadPlan = planByWorkloadId.get(workloadId);
          const isConditionalBaseline = Boolean(
            workloadPlan?.hasConditionalBaseline,
          );
          const selection = selections[workloadId] ?? {
            workloadId,
            primary: null,
            includeCommittedCapacity: false,
          };
          const selectedKey = isConditionalBaseline
            ? "none"
            : primaryKey(selection.primary);

          const availableModels = (
            modelOpportunitiesByWorkload[workloadId] ?? []
          ).filter(
            (opp): opp is AvailableOptimizationOpportunity =>
              opp.status === "available",
          );
          const cachingOpp = promptCachingByWorkload[workloadId];
          const batchOpp = batchByWorkload[workloadId];
          const routingOpp = routingByWorkload[workloadId];
          const committedOpp = committedCapacityByWorkload[workloadId];
          const radioGroupName = `combined-plan-primary-${workloadId}`;

          return (
            <li key={workloadId}>
              <article className="border border-[#cbd7cc] bg-[#fbfcfa] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="m-0 text-[0.92rem] font-[650] text-ink">
                    {item.model.name}
                    {workloadPlan?.hasConditionalBaseline ? (
                      <span className="ml-2 border border-orange bg-[#fff5eb] px-1.5 py-0.5 font-mono text-[0.65rem] font-semibold text-[#71451d]">
                        Conditional baseline
                      </span>
                    ) : null}
                  </h4>
                  {workloadPlan ? (
                    <span className="font-mono text-[0.78rem] tabular-nums text-muted">
                      {formatExactMoney(workloadPlan.baselineMonthlyCost)}{" "}
                      &#8594;{" "}
                      <strong className="text-green">
                        {formatExactMoney(workloadPlan.projectedMonthlyCost)}
                      </strong>
                    </span>
                  ) : null}
                </div>

                {workloadPlan &&
                workloadPlan.removedSelectionReasons.length > 0 ? (
                  <div
                    className="mt-3 border-l-2 border-[#b43e2d] bg-[#fff0ec] px-3 py-2 text-[0.75rem] text-[#7b271b]"
                    role="status"
                  >
                    <ul className="m-0 grid gap-1 pl-4">
                      {workloadPlan.removedSelectionReasons.map((reason) => (
                        <li key={reason}>{reason}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                <fieldset className="m-0 mt-3 border-0 p-0">
                  <legend className="mb-1.5 text-[0.78rem] font-semibold text-ink">
                    Stage A — Primary optimization (select at most one)
                  </legend>
                  {isConditionalBaseline ? (
                    <p className="mt-0 mb-2 border-l-2 border-orange pl-3 text-[0.75rem] leading-[1.45] text-[#71451d]">
                      Optimization comparisons are disabled because this workload
                      uses conditional baseline pricing. Its cost is an
                      estimate, and verified savings cannot be calculated.
                    </p>
                  ) : null}
                  <div className="grid gap-1.5 text-[0.78rem]">
                    <label
                      className={`flex items-start gap-2 ${
                        isConditionalBaseline
                          ? "cursor-not-allowed text-muted"
                          : "cursor-pointer text-ink"
                      }`}
                    >
                      <input
                        type="radio"
                        name={radioGroupName}
                        disabled={isConditionalBaseline}
                        checked={selectedKey === "none"}
                        onChange={() => onPrimaryChange(workloadId, null)}
                      />
                      <span>None (keep current baseline)</span>
                    </label>

                    {availableModels.map((opp) => {
                      const key = `model_cost:${opp.candidateModelId}`;
                      return (
                        <label
                          key={key}
                          className={`flex items-start gap-2 ${
                            isConditionalBaseline
                              ? "cursor-not-allowed text-muted"
                              : "cursor-pointer text-ink"
                          }`}
                        >
                          <input
                            type="radio"
                            name={radioGroupName}
                            disabled={isConditionalBaseline}
                            checked={selectedKey === key}
                            onChange={() =>
                              onPrimaryChange(workloadId, {
                                strategy: "model_cost",
                                candidateModelId: opp.candidateModelId,
                              })
                            }
                          />
                          <span>
                            Model switch to {opp.candidateModelName} (
                            {formatExactMoney(
                              opp.comparison.optimizedMonthlyCost,
                            )}
                            )
                          </span>
                        </label>
                      );
                    })}

                    <label
                      className={`flex items-start gap-2 ${
                        !isConditionalBaseline &&
                        cachingOpp?.status === "available"
                          ? "cursor-pointer text-ink"
                          : "cursor-not-allowed text-muted"
                      }`}
                    >
                      <input
                        type="radio"
                        name={radioGroupName}
                        disabled={
                          isConditionalBaseline ||
                          cachingOpp?.status !== "available"
                        }
                        checked={selectedKey === "prompt_caching"}
                        onChange={() =>
                          onPrimaryChange(workloadId, {
                            strategy: "prompt_caching",
                          })
                        }
                      />
                      <span>
                        Prompt Caching{" "}
                        {cachingOpp?.status === "available"
                          ? `(${formatExactMoney(cachingOpp.comparison.optimizedMonthlyCost)})`
                          : `— ${formatStatusReason(cachingOpp?.status, cachingOpp?.explanation.limitations[0])}`}
                      </span>
                    </label>

                    <label
                      className={`flex items-start gap-2 ${
                        !isConditionalBaseline &&
                        batchOpp?.status === "available"
                          ? "cursor-pointer text-ink"
                          : "cursor-not-allowed text-muted"
                      }`}
                    >
                      <input
                        type="radio"
                        name={radioGroupName}
                        disabled={
                          isConditionalBaseline ||
                          batchOpp?.status !== "available"
                        }
                        checked={selectedKey === "batch"}
                        onChange={() =>
                          onPrimaryChange(workloadId, { strategy: "batch" })
                        }
                      />
                      <span>
                        Batch Processing{" "}
                        {batchOpp?.status === "available"
                          ? `(${formatExactMoney(batchOpp.comparison.optimizedMonthlyCost)})`
                          : `— ${formatStatusReason(batchOpp?.status, batchOpp?.explanation.limitations[0])}`}
                      </span>
                    </label>

                    <label
                      className={`flex items-start gap-2 ${
                        !isConditionalBaseline &&
                        routingOpp?.status === "available"
                          ? "cursor-pointer text-ink"
                          : "cursor-not-allowed text-muted"
                      }`}
                    >
                      <input
                        type="radio"
                        name={radioGroupName}
                        disabled={
                          isConditionalBaseline ||
                          routingOpp?.status !== "available"
                        }
                        checked={selectedKey === "intelligent_routing"}
                        onChange={() =>
                          onPrimaryChange(workloadId, {
                            strategy: "intelligent_routing",
                          })
                        }
                      />
                      <span>
                        Intelligent Routing (Simulation){" "}
                        {routingOpp?.status === "available"
                          ? `(${formatExactMoney(routingOpp.comparison.optimizedMonthlyCost)})`
                          : `— ${formatStatusReason(routingOpp?.status, routingOpp?.explanation.limitations[0])}`}
                      </span>
                    </label>
                  </div>
                </fieldset>

                <div className="mt-3 border-t border-[#e6ebe6] pt-3">
                  <p className="mt-0 mb-1.5 text-[0.78rem] font-semibold text-ink">
                    Stage B — Commercial discount layer
                  </p>
                  <label
                    className={`flex items-start gap-2 text-[0.78rem] ${
                      !isConditionalBaseline &&
                      committedOpp?.status === "available"
                        ? "cursor-pointer text-ink"
                        : "cursor-not-allowed text-muted"
                    }`}
                  >
                    <input
                      type="checkbox"
                      disabled={
                        isConditionalBaseline ||
                        committedOpp?.status !== "available"
                      }
                      checked={
                        isConditionalBaseline
                          ? false
                          : selection.includeCommittedCapacity
                      }
                      onChange={(event) =>
                        onCommittedCapacityToggle(
                          workloadId,
                          event.currentTarget.checked,
                        )
                      }
                    />
                    <span>
                      Apply Committed Capacity (illustrative 20% off remaining
                      Stage A spend){" "}
                      {committedOpp?.status === "available"
                        ? ""
                        : `— ${formatStatusReason(committedOpp?.status, committedOpp?.explanation.limitations[0])}`}
                    </span>
                  </label>
                </div>

                {workloadPlan && workloadPlan.appliedSteps.length > 0 ? (
                  <div className="mt-3 border-t border-[#e6ebe6] pt-3">
                    <p className="mt-0 mb-2 font-mono text-[0.68rem] font-semibold text-green">
                      SEQUENTIAL BREAKDOWN
                    </p>
                    <ol className="m-0 grid gap-1.5 pl-4 text-[0.76rem] text-ink">
                      {workloadPlan.appliedSteps.map((step) => (
                        <li key={step.strategy}>
                          <strong>{step.label}:</strong>{" "}
                          <span className="font-mono tabular-nums">
                            {formatExactMoney(step.costBefore)} &#8594;{" "}
                            {formatExactMoney(step.costAfter)}
                          </span>{" "}
                          (saves{" "}
                          <span className="font-mono font-semibold tabular-nums text-green">
                            {formatExactMoney(step.incrementalSavings)}
                          </span>
                          )
                        </li>
                      ))}
                    </ol>
                    <p className="mt-2 mb-0 text-[0.76rem] font-semibold text-green">
                      Workload total savings:{" "}
                      <span className="font-mono tabular-nums">
                        {formatExactMoney(workloadPlan.savingsAmount)}
                      </span>{" "}
                      ({formatExactPercent(workloadPlan.savingsPercent)})
                    </p>
                  </div>
                ) : null}

                {workloadPlan && workloadPlan.limitations.length > 0 ? (
                  <ul className="mt-3 mb-0 grid gap-1 border-t border-[#e6ebe6] pt-3 pl-4 text-[0.74rem] leading-[1.45] text-muted">
                    {workloadPlan.limitations.map((limitation) => (
                      <li key={limitation}>{limitation}</li>
                    ))}
                  </ul>
                ) : null}
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
