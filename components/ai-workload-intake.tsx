"use client";

import { useState, type FormEvent } from "react";

import {
  PROVIDERS,
  getModelsByProvider,
  type ProviderId,
} from "../lib/pricing/models.ts";
import {
  WORKLOAD_TASK_TYPES,
  type WorkloadEntryFormValues,
} from "../lib/validation/workload.ts";
import {
  createDraftFormValues,
  type ExtractedWorkloadDraft,
  type IntakeExtractionResult,
} from "../lib/validation/intake.ts";

type ReviewDraft = {
  id: string;
  mentionedModel: string | null;
  issues: string[];
  assumptions: string[];
  values: WorkloadEntryFormValues;
  confirmed: boolean;
  error: string;
};

type AiWorkloadIntakeProps = {
  onConfirmDraft: (values: WorkloadEntryFormValues) => void;
};

type IntakeApiError = {
  error?: {
    code?: string;
    message?: string;
  };
};

const inputClassName =
  "min-h-11 w-full min-w-0 border border-[#aebdb1] bg-[#fbfcfa] px-[11px] text-[0.86rem] text-ink transition-colors duration-150 focus:border-green focus:bg-white focus-visible:outline-none";
const labelClassName =
  "mb-1 inline-block text-[0.78rem] font-[610] text-[#283a30]";

function createReviewDraft(draft: ExtractedWorkloadDraft): ReviewDraft {
  return {
    id: draft.draftId,
    mentionedModel: draft.mentionedModel,
    issues: draft.issues,
    assumptions: draft.assumptions,
    values: createDraftFormValues(draft),
    confirmed: false,
    error: "",
  };
}

function getApiErrorMessage(status: number, payload: IntakeApiError): string {
  if (status === 429) {
    return "The intake service is rate limited. Please wait a moment, then try again or use manual entry.";
  }

  if (payload.error?.code === "upstream_timeout") {
    return "AI extraction timed out. Please try again or use manual entry.";
  }

  return payload.error?.message ?? "Unable to extract workloads. Please try again or use manual entry.";
}

export default function AiWorkloadIntake({
  onConfirmDraft,
}: AiWorkloadIntakeProps) {
  const [description, setDescription] = useState("");
  const [drafts, setDrafts] = useState<ReviewDraft[]>([]);
  const [summaryIssues, setSummaryIssues] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [apiError, setApiError] = useState("");

  const updateDraft = (
    id: string,
    change: Partial<ReviewDraft>,
  ) => {
    setDrafts((current) =>
      current.map((draft) =>
        draft.id === id ? { ...draft, ...change } : draft,
      ),
    );
  };

  const updateDraftValue = (
    id: string,
    field: keyof WorkloadEntryFormValues,
    value: string,
  ) => {
    setDrafts((current) =>
      current.map((draft) =>
        draft.id === id
          ? {
              ...draft,
              error: "",
              values: { ...draft.values, [field]: value },
            }
          : draft,
      ),
    );
  };

  const updateDraftProvider = (id: string, provider: ProviderId) => {
    const firstModel = getModelsByProvider(provider)[0]?.id ?? "";
    setDrafts((current) =>
      current.map((draft) =>
        draft.id === id
          ? {
              ...draft,
              error: "",
              values: { ...draft.values, provider, modelId: firstModel },
            }
          : draft,
      ),
    );
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setApiError("");
    setSummaryIssues([]);

    if (description.trim().length < 10) {
      setApiError("Describe your workload in at least 10 characters.");
      return;
    }

    setIsLoading(true);
    try {
      const response = await fetch("/api/intake", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description }),
      });
      const payload = (await response.json()) as
        | { extraction: IntakeExtractionResult }
        | IntakeApiError;

      if (!response.ok || !("extraction" in payload)) {
        setApiError(
          getApiErrorMessage(response.status, payload as IntakeApiError),
        );
        return;
      }

      setDrafts(payload.extraction.drafts.map(createReviewDraft));
      setSummaryIssues(payload.extraction.summaryIssues);
    } catch {
      setApiError(
        "Unable to reach the intake service. Check your connection, then try again or use manual entry.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleConfirmDraft = (draft: ReviewDraft) => {
    if (!draft.confirmed) {
      updateDraft(draft.id, {
        error: "Confirm that you reviewed this workload before adding it.",
      });
      return;
    }

    try {
      onConfirmDraft(draft.values);
      setDrafts((current) => current.filter((item) => item.id !== draft.id));
    } catch (error) {
      if (error instanceof RangeError) {
        updateDraft(draft.id, { error: error.message });
        return;
      }

      throw error;
    }
  };

  return (
    <section
      className="mt-7 border border-[#d5e1d6] bg-[#f7faf6] p-[clamp(16px,2.3vw,22px)]"
      aria-labelledby="ai-intake-title"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="m-0 font-mono text-[0.68rem] font-semibold text-green">
            AI WORKLOAD INTAKE
          </p>
          <h3 id="ai-intake-title" className="mt-1 mb-0 text-base font-[650] text-ink">
            Describe your workload in plain English
          </h3>
        </div>
        <span className="border border-[#cbd7cc] bg-white px-2 py-1 font-mono text-[0.65rem] text-muted">
          REVIEW REQUIRED
        </span>
      </div>

      <p className="mt-2 mb-0 text-[0.8rem] leading-[1.5] text-muted">
        Describe providers, models, tasks, and monthly usage. Extracted values reflect
        what you stated, are not cost calculations, and must be reviewed before they
        are added.
      </p>
      <p className="mt-2 mb-0 text-[0.75rem] leading-[1.5] text-muted">
        Privacy: this description is sent to the TokenPilot application server and
        Groq solely to extract workload fields. Do not include secrets or sensitive
        customer data.
      </p>

      <form className="mt-4" onSubmit={handleSubmit}>
        <label htmlFor="ai-workload-description" className={labelClassName}>
          Workload description
        </label>
        <textarea
          id="ai-workload-description"
          className={`${inputClassName} min-h-28 resize-y py-2.5 leading-[1.45]`}
          value={description}
          maxLength={4000}
          placeholder="Example: We use Claude Sonnet 5.5 for customer support with 2M input tokens, 500K output tokens, and 20K requests each month."
          onChange={(event) => setDescription(event.currentTarget.value)}
          disabled={isLoading}
        />
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            className="inline-flex min-h-10 cursor-pointer items-center justify-center border border-green bg-green px-4 text-[0.8rem] font-[650] text-white transition-colors hover:bg-[#194d34] disabled:cursor-wait disabled:opacity-65"
            type="submit"
            disabled={isLoading}
          >
            {isLoading ? "Extracting workload…" : "Extract workload"}
          </button>
          <span className="font-mono text-[0.68rem] text-muted">
            {description.length} / 4000
          </span>
        </div>
      </form>

      {apiError ? (
        <p className="mt-4 mb-0 border-l-[3px] border-[#b43e2d] bg-[#fff0ec] px-3 py-2.5 text-[0.8rem] text-[#7b271b]" role="alert">
          {apiError}
        </p>
      ) : null}

      {summaryIssues.length > 0 ? (
        <div className="mt-4 border-l-[3px] border-orange bg-[#fff7ed] px-3 py-2.5 text-[0.8rem] text-[#71451d]" role="status">
          {summaryIssues.map((issue) => (
            <p key={issue} className="my-0.5">{issue}</p>
          ))}
        </div>
      ) : null}

      {drafts.length > 0 ? (
        <div className="mt-5 border-t border-[#d5e1d6] pt-5">
          <h4 className="m-0 text-[0.9rem] font-[650] text-ink">
            Review extracted workloads
          </h4>
          <p className="mt-1 mb-0 text-[0.76rem] text-muted">
            Missing values remain blank. Enter confirmed monthly totals; TokenPilot
            will not fill them in for you.
          </p>

          <div className="mt-4 grid gap-4">
            {drafts.map((draft, index) => {
              const models = getModelsByProvider(draft.values.provider as ProviderId);
              return (
                <article key={draft.id} className="border border-[#cad8cc] bg-white p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="m-0 font-mono text-[0.67rem] font-semibold text-green">
                        EXTRACTED WORKLOAD {index + 1}
                      </p>
                      {draft.mentionedModel ? (
                        <p className="mt-1 mb-0 text-[0.75rem] text-muted">
                          Mentioned model: <span className="font-medium text-ink">{draft.mentionedModel}</span>
                        </p>
                      ) : null}
                    </div>
                    <button
                      className="cursor-pointer border-0 bg-transparent p-1 text-[0.76rem] text-[#6e4038] underline underline-offset-4"
                      type="button"
                      onClick={() => setDrafts((current) => current.filter((item) => item.id !== draft.id))}
                    >
                      Remove draft
                    </button>
                  </div>

                  {draft.issues.length > 0 ? (
                    <div className="mt-3 border-l-[3px] border-orange bg-[#fff7ed] px-3 py-2 text-[0.76rem] text-[#71451d]">
                      {draft.issues.map((issue) => <p key={issue} className="my-0.5">{issue}</p>)}
                    </div>
                  ) : null}

                  <div className="mt-4 grid grid-cols-2 gap-3 max-[560px]:grid-cols-1">
                    <div>
                      <label className={labelClassName} htmlFor={`${draft.id}-provider`}>Provider</label>
                      <select id={`${draft.id}-provider`} className={inputClassName} value={draft.values.provider} onChange={(event) => updateDraftProvider(draft.id, event.currentTarget.value as ProviderId)}>
                        {PROVIDERS.map((provider) => <option key={provider.id} value={provider.id}>{provider.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelClassName} htmlFor={`${draft.id}-model`}>Verified model</label>
                      <select id={`${draft.id}-model`} className={inputClassName} value={draft.values.modelId} onChange={(event) => updateDraftValue(draft.id, "modelId", event.currentTarget.value)}>
                        {models.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelClassName} htmlFor={`${draft.id}-task`}>Task type</label>
                      <select id={`${draft.id}-task`} className={inputClassName} value={draft.values.taskType} onChange={(event) => updateDraftValue(draft.id, "taskType", event.currentTarget.value)}>
                        {WORKLOAD_TASK_TYPES.map((task) => <option key={task.id} value={task.id}>{task.label}</option>)}
                      </select>
                    </div>
                    <div>
                      <label className={labelClassName} htmlFor={`${draft.id}-requests`}>Monthly requests</label>
                      <input id={`${draft.id}-requests`} className={inputClassName} type="number" min="0" step="1" inputMode="numeric" value={draft.values.monthlyRequests} onChange={(event) => updateDraftValue(draft.id, "monthlyRequests", event.currentTarget.value)} />
                    </div>
                    <div>
                      <label className={labelClassName} htmlFor={`${draft.id}-input`}>Monthly input tokens</label>
                      <input id={`${draft.id}-input`} className={inputClassName} type="number" min="0" step="1" inputMode="numeric" value={draft.values.monthlyInputTokens} onChange={(event) => updateDraftValue(draft.id, "monthlyInputTokens", event.currentTarget.value)} />
                    </div>
                    <div>
                      <label className={labelClassName} htmlFor={`${draft.id}-output`}>Monthly output tokens</label>
                      <input id={`${draft.id}-output`} className={inputClassName} type="number" min="0" step="1" inputMode="numeric" value={draft.values.monthlyOutputTokens} onChange={(event) => updateDraftValue(draft.id, "monthlyOutputTokens", event.currentTarget.value)} />
                    </div>
                  </div>

                  {draft.assumptions.length > 0 ? (
                    <p className="mt-3 mb-0 text-[0.74rem] text-muted">
                      Notes: {draft.assumptions.join(" · ")}
                    </p>
                  ) : null}
                  {draft.error ? <p className="mt-3 mb-0 text-[0.78rem] text-[#7b271b]" role="alert">{draft.error}</p> : null}

                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <label className="flex cursor-pointer items-start gap-2 text-[0.78rem] leading-[1.35] text-[#283a30]">
                      <input type="checkbox" className="mt-0.5 h-4 w-4 accent-green" checked={draft.confirmed} onChange={(event) => updateDraft(draft.id, { confirmed: event.currentTarget.checked, error: "" })} />
                      I reviewed and confirm these values are correct monthly totals.
                    </label>
                    <button className="min-h-10 cursor-pointer border border-green bg-white px-3 text-[0.78rem] font-[650] text-green hover:bg-[#edf5ed]" type="button" onClick={() => handleConfirmDraft(draft)}>
                      Add confirmed workload
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      ) : null}
    </section>
  );
}
