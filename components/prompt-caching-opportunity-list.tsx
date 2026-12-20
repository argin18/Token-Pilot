"use client";

import type { WorkloadCostItem } from "../lib/calculations/workload-cost.ts";
import { formatExactMoney } from "../lib/optimization/format-money.ts";
import {
  PROMPT_CACHING_OBSERVED_USAGE_DISCLAIMER,
  supportsReliablePromptCaching,
} from "../lib/optimization/evaluate-prompt-caching.ts";
import type {
  ExactRatio,
  PromptCachingFormValues,
  PromptCachingOpportunity,
} from "../lib/optimization/types.ts";

type PromptCachingOpportunityListProps = {
  items: readonly WorkloadCostItem[];
  opportunities: readonly PromptCachingOpportunity[];
  values: Readonly<Record<string, PromptCachingFormValues>>;
  errors: Readonly<Record<string, string>>;
  onCachedReadInputChange: (workloadId: string, value: string) => void;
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

export default function PromptCachingOpportunityList({
  items,
  opportunities,
  values,
  errors,
  onCachedReadInputChange,
}: PromptCachingOpportunityListProps) {
  if (items.length === 0) {
    return null;
  }

  const opportunitiesByWorkloadId = new Map(
    opportunities.map((opportunity) => [opportunity.workloadId, opportunity]),
  );

  return (
    <section
      className="mt-7 border-t border-[#e6ebe6] pt-[22px]"
      aria-labelledby="prompt-caching-title"
    >
      <p className="m-0 font-mono text-[0.68rem] font-semibold text-green">
        PROMPT CACHING
      </p>
      <h3
        id="prompt-caching-title"
        className="mt-1 mb-0 text-base font-[640] text-ink"
      >
        Observed prompt-caching opportunities
      </h3>
      <p className="mt-2 mb-0 border-l-2 border-orange pl-3 text-[0.76rem] leading-[1.45] text-[#71451d]">
        {PROMPT_CACHING_OBSERVED_USAGE_DISCLAIMER}
      </p>

      <ul className="mt-4 mb-0 grid list-none gap-3 p-0">
        {items.map((item) => {
          const opportunity = opportunitiesByWorkloadId.get(item.entry.id);
          const value = values[item.entry.id]?.monthlyCachedReadInputTokens ?? "";
          const error = errors[item.entry.id];
          const inputId = `prompt-caching-cached-read-${item.entry.id}`;
          const hintId = `${inputId}-hint`;
          const errorId = `${inputId}-error`;
          const supportsObservedCacheRead = supportsReliablePromptCaching(
            item.model,
          );

          return (
            <li key={item.entry.id}>
              <article className="border border-[#cbd7cc] bg-[#fbfcfa] p-4">
                <h4 className="m-0 text-[0.92rem] font-[650] text-ink">
                  {item.model.name}
                </h4>

                {supportsObservedCacheRead ? (
                  <div className="mt-3 max-w-[340px]">
                    <label
                      className="mb-1 block text-[0.78rem] font-semibold text-ink"
                      htmlFor={inputId}
                    >
                      Monthly cached-read input tokens
                    </label>
                    <p
                      id={hintId}
                      className="mt-0 mb-1 text-[0.72rem] leading-[1.4] text-muted"
                    >
                      Enter only tokens reported as cached by your provider usage data.
                    </p>
                    <input
                      id={inputId}
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      className="min-h-10 w-full border border-[#aebdb1] bg-white px-2 font-mono text-[0.82rem] tabular-nums text-ink"
                      value={value}
                      aria-invalid={Boolean(error)}
                      aria-describedby={error ? `${hintId} ${errorId}` : hintId}
                      onChange={(event) =>
                        onCachedReadInputChange(
                          item.entry.id,
                          event.currentTarget.value,
                        )
                      }
                    />
                    {error ? (
                      <p
                        id={errorId}
                        className="mt-1 mb-0 text-[0.74rem] text-[#b43e2d]"
                        role="alert"
                      >
                        {error}
                      </p>
                    ) : null}
                  </div>
                ) : null}

                {opportunity?.status === "available" ? (
                  <>
                    <dl className="mt-4 mb-0 grid grid-cols-2 gap-3 border-t border-[#e6ebe6] pt-3 max-[480px]:grid-cols-1">
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">Baseline monthly cost</dt>
                        <dd className="mt-1 mb-0 font-mono tabular-nums text-ink">
                          {formatExactMoney(opportunity.comparison.baselineMonthlyCost)}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">Estimated optimized cost</dt>
                        <dd className="mt-1 mb-0 font-mono tabular-nums text-green">
                          {formatExactMoney(opportunity.comparison.optimizedMonthlyCost)}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">Uncached input cost</dt>
                        <dd className="mt-1 mb-0 font-mono tabular-nums text-ink">
                          {formatExactMoney(opportunity.comparison.uncachedInputCost)}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">Cached-read input cost</dt>
                        <dd className="mt-1 mb-0 font-mono tabular-nums text-green">
                          {formatExactMoney(opportunity.comparison.cachedReadInputCost)}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">Estimated monthly savings</dt>
                        <dd className="mt-1 mb-0 font-mono font-semibold tabular-nums text-green">
                          {formatExactMoney(opportunity.comparison.savingsAmount)}
                        </dd>
                      </div>
                      <div>
                        <dt className="font-mono text-[0.66rem] text-muted">Savings percentage</dt>
                        <dd className="mt-1 mb-0 font-mono tabular-nums text-ink">
                          {formatExactPercent(opportunity.comparison.savingsPercent)}
                        </dd>
                      </div>
                    </dl>
                    <div className="mt-3 border-t border-[#e6ebe6] pt-3 text-[0.74rem] leading-[1.45] text-muted">
                      <ul className="m-0 grid gap-1 pl-4">
                        {opportunity.explanation.assumptions.map((assumption) => (
                          <li key={assumption}>{assumption}</li>
                        ))}
                        {opportunity.explanation.limitations.map((limitation) => (
                          <li key={limitation}>{limitation}</li>
                        ))}
                      </ul>
                    </div>
                  </>
                ) : opportunity ? (
                  <p className="mt-4 mb-0 border-l-2 border-[#c3d0c5] pl-3 text-[0.78rem] leading-[1.45] text-muted">
                    {opportunity.explanation.limitations[0] ?? opportunity.explanation.summary}
                  </p>
                ) : null}

                {opportunity ? (
                  <ul className="mt-3 mb-0 flex flex-wrap gap-x-4 gap-y-1 list-none border-t border-[#e6ebe6] pt-3 pl-0">
                    {opportunity.explanation.pricingReferences.map((reference) => (
                      <li key={`${reference.modelId}-${reference.sourceUrl}-${reference.verifiedAt}`} className="text-[0.72rem]">
                        <a
                          className="text-green underline underline-offset-2"
                          href={reference.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {reference.modelId} source
                        </a>{" "}
                        <span className="text-muted">verified {reference.verifiedAt}</span>
                      </li>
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
