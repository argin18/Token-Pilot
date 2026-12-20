"use client";

import type { WorkloadCostItem } from "../lib/calculations/workload-cost.ts";
import { formatExactMoney } from "../lib/optimization/format-money.ts";
import {
  BATCH_PROCESSING_DISCLAIMER,
  supportsReliableBatchProcessing,
} from "../lib/optimization/evaluate-batch-processing.ts";
import type {
  BatchProcessingFormValues,
  BatchProcessingOpportunity,
  ExactRatio,
} from "../lib/optimization/types.ts";

type BatchProcessingOpportunityListProps = {
  items: readonly WorkloadCostItem[];
  opportunities: readonly BatchProcessingOpportunity[];
  decisions: Readonly<Record<string, BatchProcessingFormValues>>;
  basisErrors: Readonly<Record<string, string>>;
  onEligibilityChange: (
    workloadId: string,
    eligibility: BatchProcessingFormValues["eligibility"],
  ) => void;
  onEligibilityBasisChange: (
    workloadId: string,
    eligibilityBasis: string,
  ) => void;
};

function isBatchProcessingEligibility(
  value: string,
): value is BatchProcessingFormValues["eligibility"] {
  return (
    value === "" ||
    value === "eligible" ||
    value === "ineligible" ||
    value === "unknown"
  );
}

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

export default function BatchProcessingOpportunityList({
  items,
  opportunities,
  decisions,
  basisErrors,
  onEligibilityChange,
  onEligibilityBasisChange,
}: BatchProcessingOpportunityListProps) {
  if (items.length === 0) {
    return null;
  }

  const opportunitiesByWorkloadId = new Map(
    opportunities.map((opportunity) => [opportunity.workloadId, opportunity]),
  );

  return (
    <section
      className="mt-7 border-t border-[#e6ebe6] pt-[22px]"
      aria-labelledby="batch-processing-title"
    >
      <p className="m-0 font-mono text-[0.68rem] font-semibold text-green">
        BATCH PROCESSING
      </p>
      <h3
        id="batch-processing-title"
        className="mt-1 mb-0 text-base font-[640] text-ink"
      >
        Asynchronous batch-processing opportunities
      </h3>
      <p className="mt-2 mb-0 border-l-2 border-orange pl-3 text-[0.76rem] leading-[1.45] text-[#71451d]">
        {BATCH_PROCESSING_DISCLAIMER}
      </p>

      <ul className="mt-4 mb-0 grid list-none gap-3 p-0">
        {items.map((item) => {
          const decision = decisions[item.entry.id] ?? {
            eligibility: "",
            eligibilityBasis: "",
          };
          const opportunity = opportunitiesByWorkloadId.get(item.entry.id);
          const basisError = basisErrors[item.entry.id];
          const eligibilityId = `batch-processing-eligibility-${item.entry.id}`;
          const basisId = `batch-processing-basis-${item.entry.id}`;
          const basisHintId = `${basisId}-hint`;
          const basisErrorId = `${basisId}-error`;
          const supportsBatch = supportsReliableBatchProcessing(item.model);

          return (
            <li key={item.entry.id}>
              <article className="border border-[#cbd7cc] bg-[#fbfcfa] p-4">
                <h4 className="m-0 text-[0.92rem] font-[650] text-ink">
                  {item.model.name}
                </h4>

                {supportsBatch ? (
                  <div className="mt-3 grid grid-cols-2 gap-3 max-[480px]:grid-cols-1">
                    <div>
                      <label
                        className="mb-1 block text-[0.78rem] font-semibold text-ink"
                        htmlFor={eligibilityId}
                      >
                        Async batch eligibility (100% of workload)
                      </label>
                      <select
                        id={eligibilityId}
                        className="min-h-10 w-full border border-[#aebdb1] bg-white px-2 text-[0.82rem] text-ink"
                        value={decision.eligibility}
                        onChange={(event) => {
                          const eligibility = event.currentTarget.value;
                          if (isBatchProcessingEligibility(eligibility)) {
                            onEligibilityChange(item.entry.id, eligibility);
                          }
                        }}
                      >
                        <option value="">Select eligibility</option>
                        <option value="eligible">Eligible</option>
                        <option value="ineligible">Ineligible</option>
                        <option value="unknown">Unknown</option>
                      </select>
                    </div>
                    <div>
                      <label
                        className="mb-1 block text-[0.78rem] font-semibold text-ink"
                        htmlFor={basisId}
                      >
                        Eligibility basis
                      </label>
                      <p
                        id={basisHintId}
                        className="mt-0 mb-1 text-[0.72rem] leading-[1.4] text-muted"
                      >
                        Confirm the full monthly workload tolerates asynchronous completion ({item.model.batchProcessing?.completionWindow ?? "provider turnaround window"}) and provider account requirements.
                      </p>
                      <textarea
                        id={basisId}
                        className="min-h-10 w-full resize-y border border-[#aebdb1] bg-white px-2 py-2 text-[0.82rem] text-ink"
                        value={decision.eligibilityBasis}
                        aria-required="true"
                        aria-invalid={Boolean(basisError)}
                        aria-describedby={
                          basisError
                            ? `${basisHintId} ${basisErrorId}`
                            : basisHintId
                        }
                        onChange={(event) =>
                          onEligibilityBasisChange(
                            item.entry.id,
                            event.currentTarget.value,
                          )
                        }
                      />
                      {basisError ? (
                        <p
                          id={basisErrorId}
                          className="mt-1 mb-0 text-[0.74rem] text-[#b43e2d]"
                          role="alert"
                        >
                          {basisError}
                        </p>
                      ) : null}
                    </div>
                  </div>
                ) : null}

                {opportunity?.status === "available" ? (
                  <>
                    <dl className="mt-4 mb-0 grid grid-cols-2 gap-3 border-t border-[#e6ebe6] pt-3 max-[480px]:grid-cols-1">
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">
                          Baseline monthly cost
                        </dt>
                        <dd className="mt-1 mb-0 font-mono tabular-nums text-ink">
                          {formatExactMoney(
                            opportunity.comparison.baselineMonthlyCost,
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">
                          Estimated batch cost
                        </dt>
                        <dd className="mt-1 mb-0 font-mono tabular-nums text-green">
                          {formatExactMoney(
                            opportunity.comparison.optimizedMonthlyCost,
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">
                          Batch input cost
                        </dt>
                        <dd className="mt-1 mb-0 font-mono tabular-nums text-ink">
                          {formatExactMoney(
                            opportunity.comparison.batchInputCost,
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">
                          Batch output cost
                        </dt>
                        <dd className="mt-1 mb-0 font-mono tabular-nums text-ink">
                          {formatExactMoney(
                            opportunity.comparison.batchOutputCost,
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">
                          Potential monthly savings
                        </dt>
                        <dd className="mt-1 mb-0 font-mono font-semibold tabular-nums text-green">
                          {formatExactMoney(
                            opportunity.comparison.savingsAmount,
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">
                          Savings percentage
                        </dt>
                        <dd className="mt-1 mb-0 font-mono tabular-nums text-ink">
                          {formatExactPercent(
                            opportunity.comparison.savingsPercent,
                          )}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-3 border-t border-[#e6ebe6] pt-3 text-[0.74rem] leading-[1.45] text-muted">
                      <ul className="m-0 grid gap-1 pl-4">
                        {opportunity.explanation.assumptions.map(
                          (assumption) => (
                            <li key={assumption}>{assumption}</li>
                          ),
                        )}
                        {opportunity.explanation.limitations.map(
                          (limitation) => (
                            <li key={limitation}>{limitation}</li>
                          ),
                        )}
                      </ul>
                    </div>
                  </>
                ) : opportunity ? (
                  <div className="mt-4 border-l-2 border-[#c3d0c5] pl-3 text-[0.78rem] leading-[1.45] text-muted">
                    <ul className="m-0 grid gap-1 pl-4">
                      {Array.from(
                        new Set([
                          ...(opportunity.explanation.limitations.length > 0
                            ? opportunity.explanation.limitations
                            : [opportunity.explanation.summary]),
                          ...(supportsBatch && item.model.batchProcessing
                            ? item.model.batchProcessing.requirements
                            : []),
                        ]),
                      ).map((limitation) => (
                        <li key={limitation}>{limitation}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}

                {opportunity ? (
                  <ul className="mt-3 mb-0 flex flex-wrap gap-x-4 gap-y-1 list-none border-t border-[#e6ebe6] pt-3 pl-0">
                    {opportunity.explanation.pricingReferences.map(
                      (reference) => (
                        <li
                          key={`${reference.modelId}-${reference.sourceUrl}-${reference.verifiedAt}`}
                          className="text-[0.72rem]"
                        >
                          <a
                            className="text-green underline underline-offset-2"
                            href={reference.sourceUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {reference.modelId} source
                          </a>{" "}
                          <span className="text-muted">
                            verified {reference.verifiedAt}
                          </span>
                        </li>
                      ),
                    )}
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
