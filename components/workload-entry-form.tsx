"use client";

import type { FormEvent } from "react";
import {
  MODEL_TIERS,
  PROVIDERS,
  getModelById,
  getModelsByProvider,
  type ProviderId,
} from "../lib/pricing/models.ts";
import {
  WORKLOAD_TASK_TYPES,
  type WorkloadEntryFormValues,
} from "../lib/validation/workload.ts";

type WorkloadEntryFormProps = {
  values: WorkloadEntryFormValues;
  editingId: string | null;
  errorMessage: string;
  onFieldChange: (field: keyof WorkloadEntryFormValues, value: string) => void;
  onProviderChange: (providerId: ProviderId) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onCancelEdit: () => void;
  onReset: () => void;
};

const legendClassName =
  "mb-[13px] w-full border-b border-[#e6ebe6] p-0 pb-[9px] text-[0.88rem] font-[650] text-ink";
const labelClassName =
  "mb-1 inline-block text-[0.84rem] font-[610] text-[#283a30]";
const hintClassName =
  "mt-0 mb-[7px] min-h-[2.45em] text-[0.74rem] leading-[1.45] text-muted max-[480px]:min-h-0";
const inputFrameClassName =
  "flex min-h-[50px] min-w-0 items-center border border-[#aebdb1] bg-[#fbfcfa] transition-colors duration-150 focus-within:border-green focus-within:bg-white";
const selectClassName =
  "min-h-12 w-full min-w-0 cursor-pointer border-0 bg-transparent px-[11px] font-sans text-[0.9rem] text-ink focus-visible:outline-none";
const numberInputClassName =
  "min-h-12 w-full min-w-0 border-0 bg-transparent px-[11px] font-mono text-[max(1rem,1em)] tabular-nums text-ink focus-visible:outline-none";
const inputSuffixClassName =
  "shrink-0 whitespace-nowrap pr-3 font-mono text-[0.73rem] text-[#65756a]";

export default function WorkloadEntryForm({
  values,
  editingId,
  errorMessage,
  onFieldChange,
  onProviderChange,
  onSubmit,
  onCancelEdit,
  onReset,
}: WorkloadEntryFormProps) {
  const providerModels = getModelsByProvider(values.provider as ProviderId);
  const selectedModel = getModelById(values.modelId);

  return (
    <form className="mt-7" aria-labelledby="form-title" onSubmit={onSubmit}>
      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className={legendClassName}>Provider, model, and task</legend>
        <div className="grid grid-cols-2 gap-4 max-[480px]:grid-cols-1 max-[480px]:gap-3">
          <div className="min-w-0">
            <label htmlFor="workload-provider" className={labelClassName}>
              AI provider
            </label>
            <p className={hintClassName} id="workload-provider-hint">
              Select from the six supported provider categories.
            </p>
            <div className={inputFrameClassName}>
              <select
                id="workload-provider"
                name="provider"
                className={selectClassName}
                value={values.provider}
                aria-describedby="workload-provider-hint"
                onChange={(event) =>
                  onProviderChange(event.currentTarget.value as ProviderId)
                }
              >
                {PROVIDERS.map((provider) => (
                  <option key={provider.id} value={provider.id}>
                    {provider.name} ({provider.categoryLabel})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="min-w-0">
            <label htmlFor="workload-model" className={labelClassName}>
              Model
            </label>
            <p className={hintClassName} id="workload-model-hint">
              Models with verified public per-million-token pricing.
            </p>
            <div className={inputFrameClassName}>
              <select
                id="workload-model"
                name="modelId"
                className={selectClassName}
                value={values.modelId}
                aria-describedby="workload-model-hint"
                onChange={(event) =>
                  onFieldChange("modelId", event.currentTarget.value)
                }
              >
                {MODEL_TIERS.map((tier) => {
                  const tierModels = providerModels.filter(
                    (model) => model.tier === tier.id,
                  );
                  if (tierModels.length === 0) {
                    return null;
                  }

                  return (
                    <optgroup key={tier.id} label={tier.label}>
                      {tierModels.map((model) => (
                        <option key={model.id} value={model.id}>
                          {model.name} (${model.inputPricePerMillion}/M in, $
                          {model.outputPricePerMillion}/M out)
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
              </select>
            </div>
          </div>
        </div>

        {selectedModel ? (
          <div
            className="mt-4 border border-[#d5e1d6] border-l-[3px] border-l-green bg-[#f7faf6] px-[15px] py-[13px]"
            aria-live="polite"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[0.82rem] font-[650] text-ink">
                {selectedModel.name} ·{" "}
                <code className="font-mono text-[0.76rem] text-green">
                  {selectedModel.apiModelId}
                </code>
              </span>
              <span className="font-mono text-[0.68rem] text-muted">
                Verified {selectedModel.verifiedAt}
              </span>
            </div>
            <p className="mt-1.5 mb-1 text-[0.8rem] tabular-nums text-[#283a30]">
              Input: <strong>${selectedModel.inputPricePerMillion}</strong> / 1M
              tokens · Output:{" "}
              <strong>${selectedModel.outputPricePerMillion}</strong> / 1M tokens
              {selectedModel.cachedInputPricePerMillion !== null
                ? ` · Cached input: $${selectedModel.cachedInputPricePerMillion} / 1M`
                : ""}
            </p>
            <p className="m-0 text-[0.73rem] text-muted">
              {selectedModel.pricingNotes
                ? `${selectedModel.pricingNotes} `
                : ""}
              <a
                className="text-green underline underline-offset-[3px]"
                href={selectedModel.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Official pricing source
              </a>
            </p>
          </div>
        ) : null}

        <div className="mt-4 min-w-0">
          <label htmlFor="workload-task-type" className={labelClassName}>
            Workload / task type
          </label>
          <p className={hintClassName} id="workload-task-type-hint">
            Describe what this model handles in your application.
          </p>
          <div className={inputFrameClassName}>
            <select
              id="workload-task-type"
              name="taskType"
              className={selectClassName}
              value={values.taskType}
              aria-describedby="workload-task-type-hint"
              onChange={(event) =>
                onFieldChange("taskType", event.currentTarget.value)
              }
            >
              {WORKLOAD_TASK_TYPES.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </fieldset>

      <fieldset className="m-0 mt-[25px] min-w-0 border-0 p-0">
        <legend className={legendClassName}>Monthly workload volume</legend>
        <div className="grid grid-cols-2 gap-4 max-[480px]:grid-cols-1 max-[480px]:gap-3">
          <div className="min-w-0">
            <label htmlFor="workload-input-tokens" className={labelClassName}>
              Monthly input tokens
            </label>
            <p className={hintClassName} id="workload-input-tokens-hint">
              Total prompt/context tokens per month (already monthly total).
            </p>
            <div className={inputFrameClassName}>
              <input
                id="workload-input-tokens"
                name="monthlyInputTokens"
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                required
                className={numberInputClassName}
                value={values.monthlyInputTokens}
                aria-describedby="workload-input-tokens-hint"
                onChange={(event) =>
                  onFieldChange("monthlyInputTokens", event.currentTarget.value)
                }
              />
              <span className={inputSuffixClassName}>tokens</span>
            </div>
          </div>

          <div className="min-w-0">
            <label htmlFor="workload-output-tokens" className={labelClassName}>
              Monthly output tokens
            </label>
            <p className={hintClassName} id="workload-output-tokens-hint">
              Total generated tokens per month (already monthly total).
            </p>
            <div className={inputFrameClassName}>
              <input
                id="workload-output-tokens"
                name="monthlyOutputTokens"
                type="number"
                inputMode="numeric"
                min="0"
                step="1"
                required
                className={numberInputClassName}
                value={values.monthlyOutputTokens}
                aria-describedby="workload-output-tokens-hint"
                onChange={(event) =>
                  onFieldChange(
                    "monthlyOutputTokens",
                    event.currentTarget.value,
                  )
                }
              />
              <span className={inputSuffixClassName}>tokens</span>
            </div>
          </div>
        </div>

        <div className="mt-4 min-w-0">
          <label htmlFor="workload-requests" className={labelClassName}>
            Monthly request volume
          </label>
          <p className={hintClassName} id="workload-requests-hint">
            Number of API calls per month (metadata only; does not multiply
            monthly token totals).
          </p>
          <div className={inputFrameClassName}>
            <input
              id="workload-requests"
              name="monthlyRequests"
              type="number"
              inputMode="numeric"
              min="0"
              step="1"
              required
              className={numberInputClassName}
              value={values.monthlyRequests}
              aria-describedby="workload-requests-hint"
              onChange={(event) =>
                onFieldChange("monthlyRequests", event.currentTarget.value)
              }
            />
            <span className={inputSuffixClassName}>requests</span>
          </div>
        </div>
      </fieldset>

      {errorMessage ? (
        <p
          className="mt-4 mb-0 border-l-[3px] border-[#b43e2d] bg-[#fff0ec] px-3 py-2.5 text-[0.85rem] text-[#7b271b]"
          role="alert"
        >
          {errorMessage}
        </p>
      ) : null}

      <div className="mt-[27px] flex items-center gap-[15px] max-[480px]:flex-col max-[480px]:items-stretch max-[480px]:gap-[5px]">
        <button
          className="inline-flex min-h-[50px] cursor-pointer items-center justify-center gap-[14px] border border-green bg-green px-[17px] text-[0.86rem] font-[650] text-white transition-[background-color,transform] duration-150 hover:-translate-y-[1px] hover:bg-[#194d34]"
          type="submit"
        >
          {editingId ? "Save workload changes" : "Add workload"}
          <span className="text-[1.15rem] leading-none" aria-hidden="true">
            &#8594;
          </span>
        </button>

        {editingId ? (
          <button
            className="min-h-12 cursor-pointer border-0 bg-transparent px-2 text-[0.84rem] text-[#52645a] underline decoration-[#b7c3ba] underline-offset-4 hover:text-ink max-[480px]:self-start"
            type="button"
            onClick={onCancelEdit}
          >
            Cancel edit
          </button>
        ) : (
          <button
            className="min-h-12 cursor-pointer border-0 bg-transparent px-2 text-[0.84rem] text-[#52645a] underline decoration-[#b7c3ba] underline-offset-4 hover:text-ink max-[480px]:self-start"
            type="button"
            onClick={onReset}
          >
            Clear inputs
          </button>
        )}
      </div>
    </form>
  );
}
