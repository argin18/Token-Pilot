"use client";

import type { WorkloadCostItem } from "../lib/calculations/workload-cost.ts";
import { MODEL_CATALOG } from "../lib/pricing/models.ts";
import { formatExactMoney } from "../lib/optimization/format-money.ts";
import {
  INTELLIGENT_ROUTING_DISCLAIMER,
  supportsReliableIntelligentRouting,
} from "../lib/optimization/evaluate-intelligent-routing.ts";
import type {
  ExactRatio,
  IntelligentRoutingFormValues,
  IntelligentRoutingOpportunity,
} from "../lib/optimization/types.ts";

type IntelligentRoutingOpportunityListProps = {
  items: readonly WorkloadCostItem[];
  opportunities: readonly IntelligentRoutingOpportunity[];
  values: Readonly<Record<string, IntelligentRoutingFormValues>>;
  errors: Readonly<Record<string, string>>;
  onFieldChange: (
    workloadId: string,
    field: keyof IntelligentRoutingFormValues,
    value: string,
  ) => void;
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

export default function IntelligentRoutingOpportunityList({
  items,
  opportunities,
  values,
  errors,
  onFieldChange,
}: IntelligentRoutingOpportunityListProps) {
  if (items.length === 0) {
    return null;
  }

  const opportunitiesByWorkloadId = new Map(
    opportunities.map((opportunity) => [opportunity.workloadId, opportunity]),
  );

  return (
    <section
      className="mt-7 border-t border-[#e6ebe6] pt-[22px]"
      aria-labelledby="intelligent-routing-title"
    >
      <p className="m-0 font-mono text-[0.68rem] font-semibold text-green">
        INTELLIGENT ROUTING SIMULATION
      </p>
      <h3
        id="intelligent-routing-title"
        className="mt-1 mb-0 text-base font-[640] text-ink"
      >
        Rule-based routing cost simulation
      </h3>
      <p className="mt-2 mb-0 border-l-2 border-orange pl-3 text-[0.76rem] leading-[1.45] text-[#71451d]">
        {INTELLIGENT_ROUTING_DISCLAIMER}
      </p>

      <ul className="mt-4 mb-0 grid list-none gap-3 p-0">
        {items.map((item) => {
          const formValues = values[item.entry.id] ?? {
            eligibility: "",
            eligibilityBasis: "",
            targetModelId: "",
            routedSharePercent: "",
          };
          const opportunity = opportunitiesByWorkloadId.get(item.entry.id);
          const error = errors[item.entry.id];
          const supportsRouting = supportsReliableIntelligentRouting(item.model);

          const eligibilityId = `intelligent-routing-eligibility-${item.entry.id}`;
          const targetId = `intelligent-routing-target-${item.entry.id}`;
          const shareId = `intelligent-routing-share-${item.entry.id}`;
          const shareHintId = `${shareId}-hint`;
          const basisId = `intelligent-routing-basis-${item.entry.id}`;
          const basisHintId = `${basisId}-hint`;
          const errorId = `intelligent-routing-error-${item.entry.id}`;

          const candidateModels = MODEL_CATALOG.filter(
            (model) => model.id !== item.model.id,
          );

          return (
            <li key={item.entry.id}>
              <article className="border border-[#cbd7cc] bg-[#fbfcfa] p-4">
                <h4 className="m-0 text-[0.92rem] font-[650] text-ink">
                  {item.model.name}
                </h4>

                {supportsRouting ? (
                  <div className="mt-3 grid grid-cols-2 gap-3 max-[480px]:grid-cols-1">
                    <div>
                      <label
                        className="mb-1 block text-[0.78rem] font-semibold text-ink"
                        htmlFor={eligibilityId}
                      >
                        Routing eligibility
                      </label>
                      <select
                        id={eligibilityId}
                        className="min-h-10 w-full border border-[#aebdb1] bg-white px-2 text-[0.82rem] text-ink"
                        value={formValues.eligibility}
                        onChange={(event) =>
                          onFieldChange(
                            item.entry.id,
                            "eligibility",
                            event.currentTarget.value,
                          )
                        }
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
                        htmlFor={targetId}
                      >
                        Target model for routed traffic
                      </label>
                      <select
                        id={targetId}
                        className="min-h-10 w-full border border-[#aebdb1] bg-white px-2 text-[0.82rem] text-ink"
                        value={formValues.targetModelId}
                        onChange={(event) =>
                          onFieldChange(
                            item.entry.id,
                            "targetModelId",
                            event.currentTarget.value,
                          )
                        }
                      >
                        <option value="">Select target model</option>
                        {candidateModels.map((model) => (
                          <option key={model.id} value={model.id}>
                            {model.name} (${model.inputPricePerMillion}/M in, $
                            {model.outputPricePerMillion}/M out)
                            {model.pricingApplicability
                              ? " — Conditional pricing"
                              : ""}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        className="mb-1 block text-[0.78rem] font-semibold text-ink"
                        htmlFor={shareId}
                      >
                        Routed traffic share (%)
                      </label>
                      <p
                        id={shareHintId}
                        className="mt-0 mb-1 text-[0.72rem] leading-[1.4] text-muted"
                      >
                        Whole integer from 1 to 99 (0% is ineligible; 100% is
                        covered by Model Cost Comparison).
                      </p>
                      <input
                        id={shareId}
                        type="number"
                        inputMode="numeric"
                        min="0"
                        max="99"
                        step="1"
                        className="min-h-10 w-full border border-[#aebdb1] bg-white px-2 font-mono text-[0.82rem] tabular-nums text-ink"
                        value={formValues.routedSharePercent}
                        aria-invalid={Boolean(error)}
                        aria-describedby={
                          error ? `${shareHintId} ${errorId}` : shareHintId
                        }
                        onChange={(event) =>
                          onFieldChange(
                            item.entry.id,
                            "routedSharePercent",
                            event.currentTarget.value,
                          )
                        }
                      />
                    </div>

                    <div>
                      <label
                        className="mb-1 block text-[0.78rem] font-semibold text-ink"
                        htmlFor={basisId}
                      >
                        Routing rule / eligibility basis
                      </label>
                      <p
                        id={basisHintId}
                        className="mt-0 mb-1 text-[0.72rem] leading-[1.4] text-muted"
                      >
                        Document which subset of requests routes to the target
                        model and why it meets task requirements.
                      </p>
                      <textarea
                        id={basisId}
                        className="min-h-10 w-full resize-y border border-[#aebdb1] bg-white px-2 py-2 text-[0.82rem] text-ink"
                        value={formValues.eligibilityBasis}
                        aria-required="true"
                        aria-invalid={Boolean(error)}
                        aria-describedby={
                          error ? `${basisHintId} ${errorId}` : basisHintId
                        }
                        onChange={(event) =>
                          onFieldChange(
                            item.entry.id,
                            "eligibilityBasis",
                            event.currentTarget.value,
                          )
                        }
                      />
                    </div>
                  </div>
                ) : null}

                {error ? (
                  <p
                    id={errorId}
                    className="mt-2 mb-0 text-[0.74rem] text-[#b43e2d]"
                    role="alert"
                  >
                    {error}
                  </p>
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
                          Simulated routed cost
                        </dt>
                        <dd className="mt-1 mb-0 font-mono tabular-nums text-green">
                          {formatExactMoney(
                            opportunity.comparison.optimizedMonthlyCost,
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">
                          Retained primary ({100 - opportunity.comparison.routedSharePercent}%)
                        </dt>
                        <dd className="mt-1 mb-0 font-mono tabular-nums text-ink">
                          {formatExactMoney(
                            opportunity.comparison.retainedPrimaryCost,
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">
                          Routed to {opportunity.targetModelName} ({opportunity.comparison.routedSharePercent}%)
                        </dt>
                        <dd className="mt-1 mb-0 font-mono tabular-nums text-ink">
                          {formatExactMoney(
                            opportunity.comparison.routedTargetCost,
                          )}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">
                          Simulated monthly savings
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

                    <p className="mt-3 mb-0 border-l-2 border-orange pl-3 text-[0.75rem] leading-[1.45] text-[#71451d]">
                      {opportunity.explanation.sameTokenMixAssumption}
                    </p>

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
                      {(opportunity.explanation.limitations.length > 0
                        ? opportunity.explanation.limitations
                        : [opportunity.explanation.summary]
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
