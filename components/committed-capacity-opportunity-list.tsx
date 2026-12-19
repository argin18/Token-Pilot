"use client";

import type { WorkloadCostItem } from "../lib/calculations/workload-cost.ts";
import { formatExactMoney } from "../lib/optimization/format-money.ts";
import {
  COMMITTED_CAPACITY_DISCOUNT_DISCLOSURE,
} from "../lib/optimization/evaluate-committed-capacity.ts";
import type {
  CommittedCapacityFormValues,
  CommittedCapacityOpportunity,
  ExactRatio,
} from "../lib/optimization/types.ts";

type CommittedCapacityOpportunityListProps = {
  items: readonly WorkloadCostItem[];
  opportunities: readonly CommittedCapacityOpportunity[];
  decisions: Readonly<Record<string, CommittedCapacityFormValues>>;
  basisErrors: Readonly<Record<string, string>>;
  onEligibilityChange: (
    workloadId: string,
    eligibility: CommittedCapacityFormValues["eligibility"],
  ) => void;
  onEligibilityBasisChange: (workloadId: string, eligibilityBasis: string) => void;
};

function isCommittedCapacityEligibility(
  value: string,
): value is CommittedCapacityFormValues["eligibility"] {
  return value === "" || value === "eligible" || value === "ineligible" ||
    value === "unknown";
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

export default function CommittedCapacityOpportunityList({
  items,
  opportunities,
  decisions,
  basisErrors,
  onEligibilityChange,
  onEligibilityBasisChange,
}: CommittedCapacityOpportunityListProps) {
  if (items.length === 0) {
    return null;
  }

  const opportunitiesByWorkloadId = new Map(
    opportunities.map((opportunity) => [opportunity.workloadId, opportunity]),
  );

  return (
    <section
      className="mt-7 border-t border-[#e6ebe6] pt-[22px]"
      aria-labelledby="committed-capacity-title"
    >
      <p className="m-0 font-mono text-[0.68rem] font-semibold text-green">
        COMMITTED CAPACITY
      </p>
      <h3
        id="committed-capacity-title"
        className="mt-1 mb-0 text-base font-[640] text-ink"
      >
        Illustrative committed-capacity opportunities
      </h3>
      <p className="mt-2 mb-0 border-l-2 border-orange pl-3 text-[0.76rem] leading-[1.45] text-[#71451d]">
        {COMMITTED_CAPACITY_DISCOUNT_DISCLOSURE}
      </p>

      <ul className="mt-4 mb-0 grid list-none gap-3 p-0">
        {items.map((item) => {
          const decision = decisions[item.entry.id] ?? {
            eligibility: "",
            eligibilityBasis: "",
          };
          const opportunity = opportunitiesByWorkloadId.get(item.entry.id);
          const basisError = basisErrors[item.entry.id];
          const basisErrorId = `committed-capacity-basis-error-${item.entry.id}`;

          return (
            <li key={item.entry.id}>
              <article className="border border-[#cbd7cc] bg-[#fbfcfa] p-4">
                <h4 className="m-0 text-[0.92rem] font-[650] text-ink">
                  {item.model.name}
                </h4>
                <div className="mt-3 grid grid-cols-2 gap-3 max-[480px]:grid-cols-1">
                  <div>
                    <label
                      className="mb-1 block text-[0.78rem] font-semibold text-ink"
                      htmlFor={`committed-capacity-eligibility-${item.entry.id}`}
                    >
                      Eligibility decision
                    </label>
                    <select
                      id={`committed-capacity-eligibility-${item.entry.id}`}
                      className="min-h-10 w-full border border-[#aebdb1] bg-white px-2 text-[0.82rem] text-ink"
                      value={decision.eligibility}
                      onChange={(event) => {
                        const eligibility = event.currentTarget.value;
                        if (isCommittedCapacityEligibility(eligibility)) {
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
                      htmlFor={`committed-capacity-basis-${item.entry.id}`}
                    >
                      Eligibility basis
                    </label>
                    <textarea
                      id={`committed-capacity-basis-${item.entry.id}`}
                      className="min-h-10 w-full resize-y border border-[#aebdb1] bg-white px-2 py-2 text-[0.82rem] text-ink"
                      value={decision.eligibilityBasis}
                      aria-required="true"
                      aria-invalid={Boolean(basisError)}
                      aria-describedby={basisError ? basisErrorId : undefined}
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

                {opportunity?.status === "available" ? (
                  <dl className="mt-4 mb-0 grid grid-cols-2 gap-3 border-t border-[#e6ebe6] pt-3 max-[480px]:grid-cols-1">
                    <div>
                      <dt className="font-mono text-[0.66rem] text-muted">
                        Baseline monthly cost
                      </dt>
                      <dd className="mt-1 mb-0 font-mono tabular-nums text-ink">
                        {formatExactMoney(opportunity.comparison.baselineMonthlyCost)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[0.66rem] text-muted">
                        Illustrative optimized cost
                      </dt>
                      <dd className="mt-1 mb-0 font-mono tabular-nums text-green">
                        {formatExactMoney(opportunity.comparison.optimizedMonthlyCost)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[0.66rem] text-muted">
                        Illustrative monthly savings
                      </dt>
                      <dd className="mt-1 mb-0 font-mono font-semibold tabular-nums text-green">
                        {formatExactMoney(opportunity.comparison.savingsAmount)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-mono text-[0.66rem] text-muted">
                        Savings percentage
                      </dt>
                      <dd className="mt-1 mb-0 font-mono tabular-nums text-ink">
                        {formatExactPercent(opportunity.comparison.savingsPercent)}
                      </dd>
                    </div>
                  </dl>
                ) : opportunity ? (
                  <p className="mt-4 mb-0 border-l-2 border-[#c3d0c5] pl-3 text-[0.78rem] leading-[1.45] text-muted">
                    {opportunity.explanation.limitations[0] ?? opportunity.explanation.summary}
                  </p>
                ) : null}

                {opportunity ? (
                  <p className="mt-3 mb-0 text-[0.72rem] text-muted">
                    <a
                      className="text-green underline underline-offset-2"
                      href={opportunity.explanation.pricingReferences[0]?.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Catalog baseline pricing source
                    </a>{" "}
                    {opportunity.explanation.pricingReferences[0]
                      ? `verified ${opportunity.explanation.pricingReferences[0].verifiedAt}`
                      : null}
                  </p>
                ) : null}
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
