import type {
  AvailableOptimizationOpportunity,
  ExactRatio,
  OptimizationOpportunity,
  UnavailableOptimizationOpportunity,
} from "../lib/optimization/types.ts";
import { formatExactMoney } from "../lib/optimization/format-money.ts";

type OptimizationOpportunityListProps = {
  opportunities: readonly OptimizationOpportunity[];
};

const qualityWarning =
  "Potential cost-saving alternative only. Model quality and suitability have not been validated.";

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

export default function OptimizationOpportunityList({
  opportunities,
}: OptimizationOpportunityListProps) {
  const available = opportunities.filter(
    (opportunity): opportunity is AvailableOptimizationOpportunity =>
      opportunity.status === "available",
  );
  const unavailable = opportunities.filter(
    (opportunity): opportunity is UnavailableOptimizationOpportunity =>
      opportunity.status === "unavailable",
  );

  return (
    <section
      className="mt-7 border-t border-[#e6ebe6] pt-[22px]"
      aria-labelledby="optimization-opportunities-title"
    >
      <p className="m-0 font-mono text-[0.68rem] font-semibold text-green">
        MODEL COST COMPARISON
      </p>
      <h3
        id="optimization-opportunities-title"
        className="mt-1 mb-0 text-base font-[640] text-ink"
      >
        Potential cost-saving opportunities
      </h3>

      {available.length === 0 ? (
        <p className="mt-2 mb-0 text-[0.8rem] text-muted">
          No lower-cost alternatives with applicable catalog pricing were found.
        </p>
      ) : (
        <ul className="mt-4 mb-0 grid list-none gap-3 p-0">
          {available.map((opportunity) => (
            <li key={`${opportunity.workloadId}-${opportunity.candidateModelId}`}>
              <article className="border border-[#cbd7cc] border-l-[3px] border-l-green bg-[#fbfcfa] p-4">
                <h4 className="m-0 text-[0.92rem] font-[650] text-ink">
                  {opportunity.candidateModelName}
                </h4>
                <dl className="mt-3 mb-0 grid grid-cols-2 gap-3 max-[480px]:grid-cols-1">
                  <div>
                    <dt className="font-mono text-[0.66rem] text-muted">
                      Current model · monthly cost
                    </dt>
                    <dd className="mt-1 mb-0 text-[0.83rem] text-ink">
                      {opportunity.currentModelName} ·{" "}
                      <strong className="font-mono tabular-nums">
                        {formatExactMoney(opportunity.comparison.baselineMonthlyCost)}
                      </strong>
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[0.66rem] text-muted">
                      Candidate model · monthly cost
                    </dt>
                    <dd className="mt-1 mb-0 text-[0.83rem] text-ink">
                      <strong className="font-mono tabular-nums text-green">
                        {formatExactMoney(opportunity.comparison.optimizedMonthlyCost)}
                      </strong>
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[0.66rem] text-muted">
                      Potential monthly savings
                    </dt>
                    <dd className="mt-1 mb-0 font-mono text-[0.9rem] font-semibold tabular-nums text-green">
                      {formatExactMoney(opportunity.comparison.savingsAmount)}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-mono text-[0.66rem] text-muted">
                      Savings percentage
                    </dt>
                    <dd className="mt-1 mb-0 font-mono text-[0.9rem] tabular-nums text-ink">
                      {formatExactPercent(opportunity.comparison.savingsPercent)}
                    </dd>
                  </div>
                </dl>

                <ul className="mt-3 mb-0 flex flex-wrap gap-x-4 gap-y-1 list-none border-t border-[#e6ebe6] pt-3 pl-0">
                  {opportunity.explanation.pricingReferences.map((reference) => (
                    <li key={reference.modelId} className="text-[0.72rem]">
                      <a
                        className="text-green underline underline-offset-2"
                        href={reference.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {reference.modelId} pricing source
                      </a>{" "}
                      <span className="text-muted">
                        verified {reference.verifiedAt}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 mb-0 border-l-2 border-orange pl-3 text-[0.76rem] leading-[1.45] text-[#71451d]">
                  {qualityWarning}
                </p>
              </article>
            </li>
          ))}
        </ul>
      )}

      {unavailable.length > 0 ? (
        <details className="mt-3 border border-[#d5ddd6] bg-white px-3 py-2.5">
          <summary className="cursor-pointer text-[0.76rem] font-semibold text-[#43564a]">
            {unavailable.length} comparison{unavailable.length === 1 ? "" : "s"} unavailable
          </summary>
          <ul className="mt-2 mb-0 grid gap-2 pl-5 text-[0.74rem] text-muted">
            {unavailable.map((opportunity) => (
              <li key={`${opportunity.workloadId}-${opportunity.candidateModelId}`}>
                <span className="font-medium text-ink">
                  {opportunity.candidateModelName ?? opportunity.candidateModelId}:
                </span>{" "}
                {opportunity.explanation.limitations[0]}
                {opportunity.explanation.pricingReferences.map((reference) => (
                  <span key={reference.modelId}>
                    {" "}
                    <a
                      className="text-green underline underline-offset-2"
                      href={reference.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {reference.modelId} source ({reference.verifiedAt})
                    </a>
                  </span>
                ))}
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}