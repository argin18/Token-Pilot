"use client";

import type { WorkloadCostItem } from "../lib/calculations/workload-cost.ts";
import { getProviderById, getTierLabel } from "../lib/pricing/models.ts";
import {
  getTaskTypeLabel,
  type WorkloadEntry,
} from "../lib/validation/workload.ts";

type WorkloadListProps = {
  items: readonly WorkloadCostItem[];
  editingId: string | null;
  formatCurrency: (value: number) => string;
  onEdit: (entry: WorkloadEntry) => void;
  onRemove: (id: string) => void;
};

const integerFormatter = new Intl.NumberFormat("en-US");

function formatAverageTokens(value: number | null): string {
  if (value === null) {
    return "--";
  }

  return integerFormatter.format(Math.round(value));
}

export default function WorkloadList({
  items,
  editingId,
  formatCurrency,
  onEdit,
  onRemove,
}: WorkloadListProps) {
  if (items.length === 0) {
    return (
      <div
        className="mt-[26px] border border-dashed border-[#c4d2c6] bg-[#fafcf9] p-[18px]"
        aria-live="polite"
      >
        <p className="mb-1 mt-0 text-[0.86rem] font-[640] text-ink">
          No workload entries added yet
        </p>
        <p className="m-0 text-[0.78rem] text-muted">
          Select a provider, model, task type, and monthly token volume above to
          add your first workload.
        </p>
      </div>
    );
  }

  return (
    <section
      className="mt-7 border-t border-[#e6ebe6] pt-[22px]"
      aria-labelledby="workload-list-title"
    >
      <div>
        <div>
          <p className="mb-[7px] mt-0 font-mono text-[0.68rem] font-semibold tracking-normal text-green">
            ADDED WORKLOADS
          </p>
          <h3 id="workload-list-title" className="m-0 text-base font-[640]">
            {items.length} {items.length === 1 ? "workload" : "workloads"}
          </h3>
        </div>
      </div>

      <ul className="mt-[14px] mb-0 grid list-none gap-3 p-0">
        {items.map((item) => {
          const { entry, model, breakdown } = item;
          const provider = getProviderById(entry.provider);
          const isEditing = editingId === entry.id;

          return (
            <li
              key={entry.id}
              className={`border px-4 py-[15px] ${
                isEditing
                  ? "border-green bg-[#f5faf4]"
                  : "border-line bg-[#fbfcfa]"
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="mb-1.5 flex flex-wrap gap-1.5">
                    <span className="bg-green-soft px-[7px] py-[2px] font-mono text-[0.65rem] font-semibold text-green">
                      {provider?.name ?? entry.provider}
                    </span>
                    <span className="border border-[#cbd7cc] px-[7px] py-[2px] font-mono text-[0.65rem] font-semibold text-[#43564a]">
                      {getTierLabel(model.tier)}
                    </span>
                    {isEditing ? (
                      <span className="bg-[#fff0e8] px-[7px] py-[2px] font-mono text-[0.65rem] font-semibold text-[#a33c18]">
                        Editing
                      </span>
                    ) : null}
                  </div>
                  <h4 className="m-0 text-[0.94rem] font-[650]">
                    {model.name}
                  </h4>
                  <p className="mt-0.5 mb-0 text-[0.78rem] text-muted">
                    {getTaskTypeLabel(entry.taskType)}
                  </p>
                </div>

                <div className="text-right max-[480px]:text-left">
                  <span className="block font-mono text-[0.65rem] text-muted">
                    Monthly spend
                  </span>
                  <strong className="font-mono text-base tabular-nums text-green">
                    {formatCurrency(breakdown.totalCost)}
                  </strong>
                </div>
              </div>

              <dl className="mt-3 mb-0 grid grid-cols-3 gap-2.5 border-t border-[#e6ebe6] pt-2.5 max-[480px]:grid-cols-1 max-[480px]:gap-3">
                <div>
                  <dt className="font-mono text-[0.65rem] text-muted">
                    Input tokens
                  </dt>
                  <dd className="mt-0.5 mb-0 font-mono text-[0.75rem] tabular-nums text-ink">
                    {integerFormatter.format(entry.monthlyInputTokens)} (
                    {formatCurrency(breakdown.inputCost)})
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[0.65rem] text-muted">
                    Output tokens
                  </dt>
                  <dd className="mt-0.5 mb-0 font-mono text-[0.75rem] tabular-nums text-ink">
                    {integerFormatter.format(entry.monthlyOutputTokens)} (
                    {formatCurrency(breakdown.outputCost)})
                  </dd>
                </div>
                <div>
                  <dt className="font-mono text-[0.65rem] text-muted">
                    Monthly requests
                  </dt>
                  <dd className="mt-0.5 mb-0 font-mono text-[0.75rem] tabular-nums text-ink">
                    {integerFormatter.format(entry.monthlyRequests)}
                    {item.avgInputTokensPerRequest !== null
                      ? ` (~${formatAverageTokens(item.avgInputTokensPerRequest)} in / ${formatAverageTokens(item.avgOutputTokensPerRequest)} out per req)`
                      : ""}
                  </dd>
                </div>
              </dl>

              <div className="mt-3 flex justify-end gap-2.5">
                <button
                  type="button"
                  className="min-h-8 cursor-pointer border border-[#c3d0c5] bg-surface px-[11px] text-[0.76rem] font-semibold text-ink hover:border-green hover:text-green"
                  aria-label={`Edit ${model.name} workload`}
                  onClick={() => onEdit(entry)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="min-h-8 cursor-pointer border border-[#c3d0c5] bg-surface px-[11px] text-[0.76rem] font-semibold text-ink hover:border-[#b43e2d] hover:text-[#b43e2d]"
                  aria-label={`Remove ${model.name} workload`}
                  onClick={() => onRemove(entry.id)}
                >
                  Remove
                </button>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
