"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import WorkloadEntryForm from "../components/workload-entry-form.tsx";
import WorkloadList from "../components/workload-list.tsx";
import AiWorkloadIntake from "../components/ai-workload-intake.tsx";
import BatchProcessingOpportunityList from "../components/batch-processing-opportunity-list.tsx";
import CombinedOptimizationPlan from "../components/combined-optimization-plan.tsx";
import CommittedCapacityOpportunityList from "../components/committed-capacity-opportunity-list.tsx";
import IntelligentRoutingOpportunityList from "../components/intelligent-routing-opportunity-list.tsx";
import OptimizationOpportunityList from "../components/optimization-opportunity-list.tsx";
import PromptCachingOpportunityList from "../components/prompt-caching-opportunity-list.tsx";
import { calculatePortfolioCost } from "../lib/calculations/workload-cost.ts";
import {
  evaluateBatchProcessingOpportunity,
  reconcileBatchProcessingFormState,
  supportsReliableBatchProcessing,
} from "../lib/optimization/evaluate-batch-processing.ts";
import {
  evaluatePortfolioCombinedPlan,
  reconcilePortfolioPlanSelections,
} from "../lib/optimization/evaluate-combined-plan.ts";
import {
  buildShareablePlanUrl,
  getNextWorkloadIdNumber,
  type ShareablePlanState,
} from "../lib/optimization/shareable-plan.ts";
import { evaluateCommittedCapacityOpportunity } from "../lib/optimization/evaluate-committed-capacity.ts";
import {
  evaluateIntelligentRoutingOpportunity,
  parseOptionalRoutedSharePercent,
  reconcileIntelligentRoutingFormState,
  supportsReliableIntelligentRouting,
} from "../lib/optimization/evaluate-intelligent-routing.ts";
import { evaluateModelCostOpportunities } from "../lib/optimization/evaluate-model-cost.ts";
import {
  evaluatePromptCachingOpportunity,
  parseOptionalCachedReadInput,
  reconcilePromptCachingFormState,
  supportsReliablePromptCaching,
} from "../lib/optimization/evaluate-prompt-caching.ts";
import type {
  BatchProcessingFormValues,
  CommittedCapacityFormValues,
  IntelligentRoutingFormValues,
  OptimizationOpportunity,
  PrimaryOptimizationSelection,
  PromptCachingFormValues,
  WorkloadPlanSelection,
} from "../lib/optimization/types.ts";
import {
  calculateMonthlyCost,
  parseMonthlyCostInput,
  type MonthlyCostBreakdown,
  type MonthlyCostFormValues,
} from "../lib/monthly-cost.ts";
import {
  PROVIDERS,
  getModelsByProvider,
  type ProviderId,
} from "../lib/pricing/models.ts";
import {
  WORKLOAD_TASK_TYPES,
  parseWorkloadEntryForm,
  type WorkloadEntry,
  type WorkloadEntryFormValues,
} from "../lib/validation/workload.ts";

type CalculatorMode = "workloads" | "manual";

type NumberFieldProps = {
  id: keyof MonthlyCostFormValues;
  label: string;
  hint: string;
  value: string;
  step: string;
  inputMode: "numeric" | "decimal";
  prefix?: string;
  suffix?: string;
  onChange: (field: keyof MonthlyCostFormValues, value: string) => void;
};

const emptyManualValues: MonthlyCostFormValues = {
  inputTokens: "",
  outputTokens: "",
  inputPricePerMillion: "",
  outputPricePerMillion: "",
};

const defaultProviderId: ProviderId = PROVIDERS[0].id;
const defaultModelId: string =
  getModelsByProvider(defaultProviderId)[0]?.id ?? "";

function createEmptyWorkloadValues(
  provider: ProviderId = defaultProviderId,
): WorkloadEntryFormValues {
  const firstModel = getModelsByProvider(provider)[0]?.id ?? "";
  return {
    provider,
    modelId: firstModel,
    taskType: WORKLOAD_TASK_TYPES[0].id,
    monthlyInputTokens: "",
    monthlyOutputTokens: "",
    monthlyRequests: "",
  };
}

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 6,
});

const integerFormatter = new Intl.NumberFormat("en-US");

function NumberField({
  id,
  label,
  hint,
  value,
  step,
  inputMode,
  prefix,
  suffix,
  onChange,
}: NumberFieldProps) {
  return (
    <div className="min-w-0">
      <label
        htmlFor={id}
        className="mb-1 inline-block text-[0.84rem] font-[610] text-[#283a30]"
      >
        {label}
      </label>
      <p
        className="mt-0 mb-[7px] min-h-[2.45em] text-[0.74rem] leading-[1.45] text-muted max-[480px]:min-h-0"
        id={`${id}-hint`}
      >
        {hint}
      </p>
      <div className="flex min-h-[50px] min-w-0 items-center border border-[#aebdb1] bg-[#fbfcfa] transition-colors duration-150 focus-within:border-green focus-within:bg-white">
        {prefix ? (
          <span className="shrink-0 whitespace-nowrap pl-3 font-mono text-[0.73rem] text-[#65756a]">
            {prefix}
          </span>
        ) : null}
        <input
          id={id}
          name={id}
          type="number"
          inputMode={inputMode}
          min="0"
          step={step}
          required
          className="min-h-12 w-full min-w-0 border-0 bg-transparent px-[11px] font-mono text-[max(1rem,1em)] tabular-nums text-ink focus-visible:outline-none"
          value={value}
          aria-describedby={`${id}-hint`}
          onChange={(event) => onChange(id, event.currentTarget.value)}
        />
        {suffix ? (
          <span className="shrink-0 whitespace-nowrap pr-3 font-mono text-[0.73rem] text-[#65756a]">
            {suffix}
          </span>
        ) : null}
      </div>
    </div>
  );
}

function formatCurrency(value: number): string {
  const normalizedValue = value === 0 ? 0 : value;
  if (normalizedValue > 0 && normalizedValue < 0.0000005) {
    return "<$0.000001";
  }

  return currencyFormatter.format(normalizedValue);
}

type MonthlyCostCalculatorProps = {
  initialSharedPlan?: ShareablePlanState;
  initialShareError?: string;
};

export default function MonthlyCostCalculator({
  initialSharedPlan,
  initialShareError,
}: MonthlyCostCalculatorProps = {}) {
  const [mode, setMode] = useState<CalculatorMode>("workloads");

  // Multi-provider workload state
  const nextEntryIdRef = useRef(
    initialSharedPlan ? getNextWorkloadIdNumber(initialSharedPlan.entries) : 1,
  );
  const [entries, setEntries] = useState<WorkloadEntry[]>(
    () => initialSharedPlan?.entries ?? [],
  );
  const [workloadValues, setWorkloadValues] = useState<WorkloadEntryFormValues>(
    () => createEmptyWorkloadValues(),
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [workloadError, setWorkloadError] = useState("");
  const [committedCapacityDecisions, setCommittedCapacityDecisions] = useState<
    Record<string, CommittedCapacityFormValues>
  >(() => initialSharedPlan?.committedCapacityDecisions ?? {});
  const [committedCapacityBasisErrors, setCommittedCapacityBasisErrors] =
    useState<Record<string, string>>({});
  const [promptCachingValues, setPromptCachingValues] = useState<
    Record<string, PromptCachingFormValues>
  >(() => initialSharedPlan?.promptCachingValues ?? {});
  const [promptCachingErrors, setPromptCachingErrors] = useState<
    Record<string, string>
  >({});
  const [batchDecisions, setBatchDecisions] = useState<
    Record<string, BatchProcessingFormValues>
  >(() => initialSharedPlan?.batchDecisions ?? {});
  const [batchBasisErrors, setBatchBasisErrors] = useState<
    Record<string, string>
  >({});
  const [routingValues, setRoutingValues] = useState<
    Record<string, IntelligentRoutingFormValues>
  >(() => initialSharedPlan?.routingValues ?? {});
  const [routingErrors, setRoutingErrors] = useState<
    Record<string, string>
  >({});
  const [planSelections, setPlanSelections] = useState<
    Record<string, WorkloadPlanSelection>
  >(() => initialSharedPlan?.planSelections ?? {});
  const [planRemovedReasons, setPlanRemovedReasons] = useState<
    Record<string, readonly string[]>
  >({});
  const [shareStatus, setShareStatus] = useState<{
    kind: "copied" | "error";
    message: string;
  } | null>(null);

  // Manual custom-rate state
  const [manualValues, setManualValues] =
    useState<MonthlyCostFormValues>(emptyManualValues);
  const [manualResult, setManualResult] =
    useState<MonthlyCostBreakdown | null>(null);
  const [manualError, setManualError] = useState("");

  const handleManualValueChange = (
    field: keyof MonthlyCostFormValues,
    value: string,
  ) => {
    setManualValues((current) => ({ ...current, [field]: value }));
    setManualResult(null);
    setManualError("");
  };

  const handleManualSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setManualError("");

    try {
      const parsedInput = parseMonthlyCostInput(manualValues);
      setManualResult(calculateMonthlyCost(parsedInput));
    } catch (error) {
      if (error instanceof RangeError) {
        setManualResult(null);
        setManualError(error.message);
        return;
      }

      throw error;
    }
  };

  const handleManualReset = () => {
    setManualValues({ ...emptyManualValues });
    setManualResult(null);
    setManualError("");
  };

  const handleWorkloadFieldChange = (
    field: keyof WorkloadEntryFormValues,
    value: string,
  ) => {
    setWorkloadValues((current) => ({ ...current, [field]: value }));
    setWorkloadError("");
  };

  const handleWorkloadProviderChange = (providerId: ProviderId) => {
    const firstModel = getModelsByProvider(providerId)[0]?.id ?? "";
    setWorkloadValues((current) => ({
      ...current,
      provider: providerId,
      modelId: firstModel,
    }));
    setWorkloadError("");
  };

  const handleWorkloadSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setWorkloadError("");

    try {
      if (editingId) {
        const updatedEntry = parseWorkloadEntryForm(workloadValues, editingId);
        const reconciled = reconcilePromptCachingFormState(
          updatedEntry,
          promptCachingValues[editingId],
        );
        const reconciledBatch = reconcileBatchProcessingFormState(
          updatedEntry,
          batchDecisions[editingId],
        );
        const reconciledRouting = reconcileIntelligentRoutingFormState(
          updatedEntry,
          routingValues[editingId],
        );

        setEntries((current) =>
          current.map((entry) =>
            entry.id === editingId ? updatedEntry : entry,
          ),
        );
        setPromptCachingValues((current) => {
          if (reconciled.value === undefined) {
            if (!(editingId in current)) {
              return current;
            }
            const remaining = { ...current };
            delete remaining[editingId];
            return remaining;
          }

          return {
            ...current,
            [editingId]: reconciled.value,
          };
        });
        setPromptCachingErrors((current) => {
          if (!reconciled.error) {
            if (!(editingId in current)) {
              return current;
            }
            const remaining = { ...current };
            delete remaining[editingId];
            return remaining;
          }

          return {
            ...current,
            [editingId]: reconciled.error,
          };
        });
        setBatchDecisions((current) => {
          if (reconciledBatch.decision === undefined) {
            if (!(editingId in current)) {
              return current;
            }
            const remaining = { ...current };
            delete remaining[editingId];
            return remaining;
          }

          return {
            ...current,
            [editingId]: reconciledBatch.decision,
          };
        });
        setBatchBasisErrors((current) => {
          if (!reconciledBatch.error) {
            if (!(editingId in current)) {
              return current;
            }
            const remaining = { ...current };
            delete remaining[editingId];
            return remaining;
          }

          return {
            ...current,
            [editingId]: reconciledBatch.error,
          };
        });
        setRoutingValues((current) => {
          if (reconciledRouting.values === undefined) {
            if (!(editingId in current)) {
              return current;
            }
            const remaining = { ...current };
            delete remaining[editingId];
            return remaining;
          }

          return {
            ...current,
            [editingId]: reconciledRouting.values,
          };
        });
        setRoutingErrors((current) => {
          if (!reconciledRouting.error) {
            if (!(editingId in current)) {
              return current;
            }
            const remaining = { ...current };
            delete remaining[editingId];
            return remaining;
          }

          return {
            ...current,
            [editingId]: reconciledRouting.error,
          };
        });
        setEditingId(null);
        setWorkloadValues(createEmptyWorkloadValues(updatedEntry.provider));
        return;
      }

      const newId = `workload-${nextEntryIdRef.current}`;
      nextEntryIdRef.current += 1;
      const newEntry = parseWorkloadEntryForm(workloadValues, newId);
      setEntries((current) => [...current, newEntry]);
      setWorkloadValues((current) => ({
        ...current,
        monthlyInputTokens: "",
        monthlyOutputTokens: "",
        monthlyRequests: "",
      }));
    } catch (error) {
      if (error instanceof RangeError) {
        setWorkloadError(error.message);
        return;
      }

      throw error;
    }
  };

  const handleConfirmIntakeDraft = (values: WorkloadEntryFormValues) => {
    const newId = `workload-${nextEntryIdRef.current}`;
    const newEntry = parseWorkloadEntryForm(values, newId);
    nextEntryIdRef.current += 1;
    setEntries((current) => [...current, newEntry]);
  };

  const handleEditEntry = (entry: WorkloadEntry) => {
    setEditingId(entry.id);
    setWorkloadValues({
      provider: entry.provider,
      modelId: entry.modelId,
      taskType: entry.taskType,
      monthlyInputTokens: String(entry.monthlyInputTokens),
      monthlyOutputTokens: String(entry.monthlyOutputTokens),
      monthlyRequests: String(entry.monthlyRequests),
    });
    setWorkloadError("");
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setWorkloadValues(createEmptyWorkloadValues());
    setWorkloadError("");
  };

  const handleRemoveEntry = (id: string) => {
    setEntries((current) => current.filter((entry) => entry.id !== id));
    setCommittedCapacityDecisions((current) => {
      const remaining = { ...current };
      delete remaining[id];
      return remaining;
    });
    setCommittedCapacityBasisErrors((current) => {
      const remaining = { ...current };
      delete remaining[id];
      return remaining;
    });
    setPromptCachingValues((current) => {
      const remaining = { ...current };
      delete remaining[id];
      return remaining;
    });
    setPromptCachingErrors((current) => {
      const remaining = { ...current };
      delete remaining[id];
      return remaining;
    });
    setBatchDecisions((current) => {
      const remaining = { ...current };
      delete remaining[id];
      return remaining;
    });
    setBatchBasisErrors((current) => {
      const remaining = { ...current };
      delete remaining[id];
      return remaining;
    });
    setRoutingValues((current) => {
      const remaining = { ...current };
      delete remaining[id];
      return remaining;
    });
    setRoutingErrors((current) => {
      const remaining = { ...current };
      delete remaining[id];
      return remaining;
    });
    setPlanSelections((current) => {
      const remaining = { ...current };
      delete remaining[id];
      return remaining;
    });
    setPlanRemovedReasons((current) => {
      const remaining = { ...current };
      delete remaining[id];
      return remaining;
    });
    if (editingId === id) {
      setEditingId(null);
      setWorkloadValues(createEmptyWorkloadValues());
      setWorkloadError("");
    }
  };

  const getCommittedCapacityInput = (
    entry: WorkloadEntry,
    decision: CommittedCapacityFormValues | undefined,
  ) => ({
    workload: entry,
    eligibility: decision?.eligibility || undefined,
    eligibilityBasis: decision?.eligibilityBasis === ""
      ? undefined
      : decision?.eligibilityBasis,
  });

  const validateCommittedCapacityDecision = (
    workloadId: string,
    decision: CommittedCapacityFormValues,
  ) => {
    const entry = entries.find((item) => item.id === workloadId);
    if (!entry) {
      return;
    }

    try {
      evaluateCommittedCapacityOpportunity(
        getCommittedCapacityInput(entry, decision),
      );
      setCommittedCapacityBasisErrors((current) => {
        const remaining = { ...current };
        delete remaining[workloadId];
        return remaining;
      });
    } catch (error) {
      if (error instanceof RangeError) {
        setCommittedCapacityBasisErrors((current) => ({
          ...current,
          [workloadId]: error.message,
        }));
        return;
      }

      throw error;
    }
  };

  const handleCommittedCapacityEligibilityChange = (
    workloadId: string,
    eligibility: CommittedCapacityFormValues["eligibility"],
  ) => {
    const decision = {
      eligibility,
      eligibilityBasis:
        committedCapacityDecisions[workloadId]?.eligibilityBasis ?? "",
    };
    setCommittedCapacityDecisions((current) => {
      return { ...current, [workloadId]: decision };
    });
    validateCommittedCapacityDecision(workloadId, decision);
  };

  const handleCommittedCapacityBasisChange = (
    workloadId: string,
    eligibilityBasis: string,
  ) => {
    const decision = {
      eligibility: committedCapacityDecisions[workloadId]?.eligibility ?? "",
      eligibilityBasis,
    };
    setCommittedCapacityDecisions((current) => {
      return { ...current, [workloadId]: decision };
    });
    validateCommittedCapacityDecision(workloadId, decision);
  };

  const validatePromptCachingInput = (
    entry: WorkloadEntry,
    value: PromptCachingFormValues,
  ) => {
    const reconciled = reconcilePromptCachingFormState(entry, value);
    if (reconciled.value === undefined) {
      setPromptCachingValues((current) => {
        if (!(entry.id in current)) {
          return current;
        }
        const remaining = { ...current };
        delete remaining[entry.id];
        return remaining;
      });
    }

    setPromptCachingErrors((current) => {
      if (!reconciled.error) {
        if (!(entry.id in current)) {
          return current;
        }
        const remaining = { ...current };
        delete remaining[entry.id];
        return remaining;
      }

      return {
        ...current,
        [entry.id]: reconciled.error,
      };
    });
  };

  const handleCachedReadInputChange = (workloadId: string, rawValue: string) => {
    const value = { monthlyCachedReadInputTokens: rawValue };
    setPromptCachingValues((current) => ({
      ...current,
      [workloadId]: value,
    }));
    const entry = entries.find((item) => item.id === workloadId);
    if (entry) {
      validatePromptCachingInput(entry, value);
    }
  };

  const validateBatchProcessingDecision = (
    entry: WorkloadEntry,
    decision: BatchProcessingFormValues,
  ) => {
    const reconciled = reconcileBatchProcessingFormState(entry, decision);
    if (reconciled.decision === undefined) {
      setBatchDecisions((current) => {
        if (!(entry.id in current)) {
          return current;
        }
        const remaining = { ...current };
        delete remaining[entry.id];
        return remaining;
      });
    }

    setBatchBasisErrors((current) => {
      if (!reconciled.error) {
        if (!(entry.id in current)) {
          return current;
        }
        const remaining = { ...current };
        delete remaining[entry.id];
        return remaining;
      }

      return {
        ...current,
        [entry.id]: reconciled.error,
      };
    });
  };

  const handleBatchEligibilityChange = (
    workloadId: string,
    eligibility: BatchProcessingFormValues["eligibility"],
  ) => {
    const decision = {
      eligibility,
      eligibilityBasis: batchDecisions[workloadId]?.eligibilityBasis ?? "",
    };
    setBatchDecisions((current) => ({ ...current, [workloadId]: decision }));
    const entry = entries.find((item) => item.id === workloadId);
    if (entry) {
      validateBatchProcessingDecision(entry, decision);
    }
  };

  const handleBatchEligibilityBasisChange = (
    workloadId: string,
    eligibilityBasis: string,
  ) => {
    const decision = {
      eligibility: batchDecisions[workloadId]?.eligibility ?? "",
      eligibilityBasis,
    };
    setBatchDecisions((current) => ({ ...current, [workloadId]: decision }));
    const entry = entries.find((item) => item.id === workloadId);
    if (entry) {
      validateBatchProcessingDecision(entry, decision);
    }
  };

  const validateIntelligentRoutingInput = (
    entry: WorkloadEntry,
    nextValues: IntelligentRoutingFormValues,
  ) => {
    const reconciled = reconcileIntelligentRoutingFormState(entry, nextValues);
    if (reconciled.values === undefined) {
      setRoutingValues((current) => {
        if (!(entry.id in current)) {
          return current;
        }
        const remaining = { ...current };
        delete remaining[entry.id];
        return remaining;
      });
    }

    setRoutingErrors((current) => {
      if (!reconciled.error) {
        if (!(entry.id in current)) {
          return current;
        }
        const remaining = { ...current };
        delete remaining[entry.id];
        return remaining;
      }

      return {
        ...current,
        [entry.id]: reconciled.error,
      };
    });
  };

  const handleIntelligentRoutingFieldChange = (
    workloadId: string,
    field: keyof IntelligentRoutingFormValues,
    value: string,
  ) => {
    const currentValues = routingValues[workloadId] ?? {
      eligibility: "",
      eligibilityBasis: "",
      targetModelId: "",
      routedSharePercent: "",
    };
    const nextValues: IntelligentRoutingFormValues = {
      ...currentValues,
      [field]: value,
    };
    setRoutingValues((current) => ({ ...current, [workloadId]: nextValues }));
    const entry = entries.find((item) => item.id === workloadId);
    if (entry) {
      validateIntelligentRoutingInput(entry, nextValues);
    }
  };

  const handlePlanPrimaryChange = (
    workloadId: string,
    primary: PrimaryOptimizationSelection | null,
  ) => {
    setPlanSelections((current) => ({
      ...current,
      [workloadId]: {
        workloadId,
        primary,
        includeCommittedCapacity:
          current[workloadId]?.includeCommittedCapacity ?? false,
      },
    }));
    setPlanRemovedReasons((current) => {
      if (!(workloadId in current)) {
        return current;
      }
      const remaining = { ...current };
      delete remaining[workloadId];
      return remaining;
    });
  };

  const handlePlanCommittedCapacityToggle = (
    workloadId: string,
    includeCommittedCapacity: boolean,
  ) => {
    setPlanSelections((current) => ({
      ...current,
      [workloadId]: {
        workloadId,
        primary: current[workloadId]?.primary ?? null,
        includeCommittedCapacity,
      },
    }));
    setPlanRemovedReasons((current) => {
      if (!(workloadId in current)) {
        return current;
      }
      const remaining = { ...current };
      delete remaining[workloadId];
      return remaining;
    });
  };

  const handleCopyShareLink = async () => {
    const built = buildShareablePlanUrl(window.location.origin, {
      entries,
      committedCapacityDecisions,
      promptCachingValues,
      batchDecisions,
      routingValues,
      planSelections,
    });

    if (!built.ok) {
      setShareStatus({ kind: "error", message: built.error });
      return;
    }

    if (!navigator.clipboard?.writeText) {
      setShareStatus({
        kind: "error",
        message: "Clipboard access is unavailable in this browser.",
      });
      return;
    }

    try {
      await navigator.clipboard.writeText(built.url);
      setShareStatus({
        kind: "copied",
        message: "Share link copied to clipboard.",
      });
    } catch {
      setShareStatus({
        kind: "error",
        message: "Could not copy link to clipboard. Check browser permissions.",
      });
    }
  };

  const handleResetWorkloadForm = () => {
    setWorkloadValues({
      provider: defaultProviderId,
      modelId: defaultModelId,
      taskType: WORKLOAD_TASK_TYPES[0].id,
      monthlyInputTokens: "",
      monthlyOutputTokens: "",
      monthlyRequests: "",
    });
    setWorkloadError("");
  };

  const portfolioSummary =
    entries.length > 0 ? calculatePortfolioCost(entries) : null;
  const modelOpportunities = mode === "workloads" && portfolioSummary
    ? portfolioSummary.items.flatMap((item) =>
        evaluateModelCostOpportunities({ workload: item.entry }),
      )
    : [];
  const committedCapacityOpportunities = mode === "workloads" && portfolioSummary
    ? portfolioSummary.items.flatMap((item) => {
        const decision = committedCapacityDecisions[item.entry.id];
        if (committedCapacityBasisErrors[item.entry.id]) {
          return [];
        }
        return evaluateCommittedCapacityOpportunity(
          getCommittedCapacityInput(item.entry, decision),
        );
      })
    : [];
  const promptCachingOpportunities = mode === "workloads" && portfolioSummary
    ? portfolioSummary.items.flatMap((item) => {
        if (promptCachingErrors[item.entry.id]) {
          return [];
        }

        const value = promptCachingValues[item.entry.id];
        try {
          return evaluatePromptCachingOpportunity({
            workload: item.entry,
            monthlyCachedReadInputTokens: supportsReliablePromptCaching(
              item.model,
            )
              ? parseOptionalCachedReadInput(
                  value?.monthlyCachedReadInputTokens ?? "",
                )
              : undefined,
          });
        } catch (error) {
          if (error instanceof RangeError) {
            return [];
          }

          throw error;
        }
      })
    : [];
  const batchProcessingOpportunities = mode === "workloads" && portfolioSummary
    ? portfolioSummary.items.flatMap((item) => {
        if (batchBasisErrors[item.entry.id]) {
          return [];
        }

        const decision = batchDecisions[item.entry.id];
        const supportsBatch = supportsReliableBatchProcessing(item.model);
        try {
          return evaluateBatchProcessingOpportunity({
            workload: item.entry,
            eligibility: supportsBatch
              ? decision?.eligibility || undefined
              : undefined,
            eligibilityBasis:
              supportsBatch && decision?.eligibilityBasis !== ""
                ? decision?.eligibilityBasis
                : undefined,
          });
        } catch (error) {
          if (error instanceof RangeError) {
            return [];
          }

          throw error;
        }
      })
    : [];
  const intelligentRoutingOpportunities = mode === "workloads" && portfolioSummary
    ? portfolioSummary.items.flatMap((item) => {
        if (routingErrors[item.entry.id]) {
          return [];
        }

        const formValues = routingValues[item.entry.id];
        const supportsRouting = supportsReliableIntelligentRouting(item.model);
        try {
          return evaluateIntelligentRoutingOpportunity({
            workload: item.entry,
            eligibility: supportsRouting
              ? formValues?.eligibility || undefined
              : undefined,
            eligibilityBasis:
              supportsRouting && formValues?.eligibilityBasis !== ""
                ? formValues?.eligibilityBasis
                : undefined,
            targetModelId:
              supportsRouting && formValues?.targetModelId !== ""
                ? formValues?.targetModelId
                : undefined,
            routedSharePercent: supportsRouting
              ? parseOptionalRoutedSharePercent(
                  formValues?.routedSharePercent ?? "",
                )
              : undefined,
          });
        } catch (error) {
          if (error instanceof RangeError) {
            return [];
          }

          throw error;
        }
      })
    : [];

  const modelOpportunitiesByWorkload: Record<
    string,
    readonly OptimizationOpportunity[]
  > = {};
  for (const opportunity of modelOpportunities) {
    modelOpportunitiesByWorkload[opportunity.workloadId] = [
      ...(modelOpportunitiesByWorkload[opportunity.workloadId] ?? []),
      opportunity,
    ];
  }
  const promptCachingByWorkload = Object.fromEntries(
    promptCachingOpportunities.map((opportunity) => [
      opportunity.workloadId,
      opportunity,
    ]),
  );
  const batchByWorkload = Object.fromEntries(
    batchProcessingOpportunities.map((opportunity) => [
      opportunity.workloadId,
      opportunity,
    ]),
  );
  const routingByWorkload = Object.fromEntries(
    intelligentRoutingOpportunities.map((opportunity) => [
      opportunity.workloadId,
      opportunity,
    ]),
  );
  const committedCapacityByWorkload = Object.fromEntries(
    committedCapacityOpportunities.map((opportunity) => [
      opportunity.workloadId,
      opportunity,
    ]),
  );
  const combinedPlanInputs = useMemo(
    () =>
      mode === "workloads" && portfolioSummary
        ? portfolioSummary.items.map((item) => ({
            workload: item.entry,
            selection: planSelections[item.entry.id],
            removedSelectionReasons: planRemovedReasons[item.entry.id],
            modelOpportunities:
              modelOpportunitiesByWorkload[item.entry.id] ?? [],
            promptCachingOpportunity: promptCachingByWorkload[item.entry.id],
            batchOpportunity: batchByWorkload[item.entry.id],
            routingOpportunity: routingByWorkload[item.entry.id],
            committedCapacityOpportunity:
              committedCapacityByWorkload[item.entry.id],
          }))
        : [],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      mode,
      entries,
      committedCapacityDecisions,
      committedCapacityBasisErrors,
      promptCachingValues,
      promptCachingErrors,
      batchDecisions,
      batchBasisErrors,
      routingValues,
      routingErrors,
      planSelections,
      planRemovedReasons,
    ],
  );

  useEffect(() => {
    if (mode !== "workloads" || combinedPlanInputs.length === 0) {
      return;
    }

    const reconciled = reconcilePortfolioPlanSelections(
      combinedPlanInputs,
      planSelections,
    );
    if (!reconciled.changed) {
      return;
    }

    setPlanSelections(reconciled.nextSelections);
    if (Object.keys(reconciled.removedReasonsByWorkload).length > 0) {
      setPlanRemovedReasons((current) => ({
        ...current,
        ...reconciled.removedReasonsByWorkload,
      }));
    }
  }, [mode, combinedPlanInputs, planSelections]);

  const portfolioCombinedPlan = mode === "workloads" && portfolioSummary
    ? evaluatePortfolioCombinedPlan(combinedPlanInputs)
    : null;

  const activeInputCost =
    mode === "workloads"
      ? (portfolioSummary?.totalInputCost ?? 0)
      : (manualResult?.inputCost ?? 0);
  const activeOutputCost =
    mode === "workloads"
      ? (portfolioSummary?.totalOutputCost ?? 0)
      : (manualResult?.outputCost ?? 0);
  const activeTotalCost =
    mode === "workloads"
      ? (portfolioSummary?.totalMonthlyCost ?? 0)
      : (manualResult?.totalCost ?? 0);

  const hasActiveResult =
    mode === "workloads" ? portfolioSummary !== null : manualResult !== null;

  const inputShare =
    hasActiveResult && activeTotalCost > 0
      ? (activeInputCost / activeTotalCost) * 100
      : 0;
  const outputShare =
    hasActiveResult && activeTotalCost > 0
      ? (activeOutputCost / activeTotalCost) * 100
      : 0;

  return (
    <div
      className="grid min-h-screen grid-cols-[248px_minmax(0,1fr)] max-[1120px]:grid-cols-[210px_minmax(0,1fr)] max-[820px]:grid-cols-1"
      id="top"
    >
      <a
        className="fixed top-3 left-3 z-20 -translate-y-[160%] bg-ink px-4 py-3 text-white no-underline focus:translate-y-0"
        href="#main-content"
      >
        Skip to content
      </a>

      <aside
        className="flex min-h-screen flex-col border-r border-line bg-sidebar pt-[30px] px-[18px] pb-[22px] max-[820px]:grid max-[820px]:min-h-0 max-[820px]:grid-cols-[auto_1fr] max-[820px]:items-center max-[820px]:gap-x-[25px] max-[820px]:gap-y-[14px] max-[820px]:border-r-0 max-[820px]:border-b max-[820px]:px-[22px] max-[820px]:py-[14px] max-[480px]:grid-cols-1 max-[480px]:gap-[10px] max-[480px]:px-[17px] max-[480px]:pt-[13px] max-[480px]:pb-[10px]"
        aria-label="TokenPilot workspace"
      >
        <a
          className="mt-0 mr-0 mb-[60px] ml-[5px] inline-flex w-fit items-center gap-[11px] text-[1.1rem] font-[720] tracking-normal no-underline max-[820px]:m-0"
          href="#top"
          aria-label="TokenPilot home"
        >
          <span
            className="grid h-[31px] w-[31px] place-items-center rounded-[8px_8px_8px_2px] bg-green font-mono text-[0.9rem] font-bold text-white"
            aria-hidden="true"
          >
            T
          </span>
          <span>tokenpilot</span>
        </a>

        <p className="mt-0 mr-0 mb-3 ml-3 font-mono text-[0.68rem] font-semibold tracking-normal text-muted max-[820px]:hidden">
          WORKSPACE
        </p>
        <nav
          className="grid gap-[5px] max-[820px]:flex max-[820px]:justify-end max-[820px]:gap-[5px] max-[480px]:justify-start"
          aria-label="Workspace navigation"
        >
          <a
            className="flex min-h-12 items-center gap-[11px] border-l-2 border-l-green bg-white/82 px-3 text-[0.9rem] font-[650] text-ink no-underline transition-colors duration-[160ms] hover:bg-white/54 hover:text-ink max-[820px]:min-h-[42px] max-[820px]:px-[10px] max-[820px]:text-[0.79rem] max-[480px]:min-h-10 max-[480px]:flex-auto"
            href="#estimator"
            aria-current="page"
          >
            <span className="font-mono text-[0.68rem] text-green">01</span>
            <span>Cost estimator</span>
          </a>
          <a
            className="flex min-h-12 items-center gap-[11px] border-l-2 border-transparent px-3 text-[0.9rem] text-[#43564a] no-underline transition-colors duration-[160ms] hover:bg-white/54 hover:text-ink max-[820px]:min-h-[42px] max-[820px]:px-[10px] max-[820px]:text-[0.79rem] max-[480px]:min-h-10 max-[480px]:flex-auto"
            href="#method"
          >
            <span className="font-mono text-[0.68rem] text-[#718078]">02</span>
            <span>Calculation notes</span>
          </a>
        </nav>

        <div className="mt-auto flex items-start gap-[10px] border-t border-[#cbd7cc] px-[10px] py-[15px] max-[820px]:hidden">
          <span
            className="mt-[5px] h-2 w-2 shrink-0 rounded-full bg-[#368457] shadow-[0_0_0_3px_rgb(54_132_87_/_13%)]"
            aria-hidden="true"
          />
          <div>
            <p className="mt-0 mb-[3px] font-mono text-[0.68rem] font-semibold tracking-normal text-ink">
              LOCAL CALCULATION
            </p>
            <span className="text-[0.78rem] text-muted">
              Your inputs stay in this page.
            </span>
          </div>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="flex min-h-[66px] items-center justify-between gap-5 border-b border-line bg-white/58 px-[clamp(22px,4vw,58px)] max-[480px]:min-h-[54px] max-[480px]:px-[17px]">
          <p className="m-0 font-mono text-[0.68rem] font-semibold tracking-normal text-muted max-[480px]:text-[0.59rem]">
            LLM COST INTELLIGENCE
          </p>
          <div
            className="inline-flex items-center gap-3 font-mono text-[0.7rem] text-[#43564a] max-[480px]:gap-2 max-[480px]:text-[0.64rem]"
            aria-label="Current workspace settings"
          >
            <span>Monthly view</span>
            <span className="h-[15px] w-px bg-[#c9d2cb]" aria-hidden="true" />
            <span>USD</span>
          </div>
        </header>

        <main
          className="mx-auto w-[min(100%,1440px)] px-[clamp(22px,4vw,58px)] pt-11 pb-[25px] max-[820px]:pt-[34px] max-[480px]:px-4 max-[480px]:pt-[29px] max-[480px]:pb-5"
          id="main-content"
        >
          <section
            className="animate-rise-in mb-[30px] flex items-end justify-between gap-6 max-[480px]:mb-[22px]"
            aria-labelledby="page-title"
          >
            <div>
              <p className="mt-0 mb-[13px] flex items-center gap-[9px] font-mono text-[0.68rem] font-semibold tracking-normal text-green">
                <span
                  className="h-[7px] w-[7px] shrink-0 rotate-45 rounded-[1px] bg-orange"
                  aria-hidden="true"
                />
                SPEND BASELINE / 01
              </p>
              <h1
                id="page-title"
                className="m-0 text-[clamp(2rem,3.2vw,2.85rem)] font-[620] leading-[1.1] tracking-normal max-[480px]:text-[2rem]"
              >
                Cost estimator
              </h1>
              <p className="mt-[11px] mb-0 max-w-[560px] text-[0.98rem] text-muted">
                Turn monthly token volume into a clear, auditable spend baseline
                across providers or with custom rates.
              </p>
            </div>
            <p
              className="m-0 mb-1 whitespace-nowrap font-mono text-[0.76rem] text-[#819087] max-[480px]:hidden"
              aria-hidden="true"
            >
              <span className="text-[1.45rem] text-green">01</span> / 01
            </p>
          </section>

          <div
            className="grid scroll-mt-5 grid-cols-[minmax(0,1.4fr)_minmax(290px,0.8fr)] items-stretch gap-4 max-[820px]:grid-cols-[minmax(0,1fr)_minmax(250px,0.82fr)] max-[680px]:grid-cols-1"
            id="estimator"
          >
            <section
              className="animate-rise-in [animation-delay:70ms] [animation-duration:500ms] min-w-0 border border-line bg-surface p-[clamp(22px,3vw,34px)] shadow-[0_14px_36px_rgb(24_49_34_/_5%)] max-[480px]:px-[17px] max-[480px]:py-[21px]"
              aria-labelledby="form-title"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="mt-0 mb-[7px] font-mono text-[0.68rem] font-semibold tracking-normal text-green">
                    YOUR WORKLOAD
                  </p>
                  <h2
                    id="form-title"
                    className="m-0 text-[1.22rem] font-[640] leading-[1.25] tracking-normal"
                  >
                    {mode === "workloads"
                      ? "Multi-provider workloads"
                      : "Add usage and custom rates"}
                  </h2>
                </div>
                <span
                  className="grid h-[34px] w-[34px] place-items-center rounded-full border border-[#cadbce] font-mono text-[0.7rem] text-green"
                  aria-label="Step 1"
                >
                  01
                </span>
              </div>

              <div
                className="mt-5 inline-flex flex-wrap gap-1.5 border border-line bg-[#f5f8f3] p-1"
                role="tablist"
                aria-label="Calculator input mode"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "workloads"}
                  className={`min-h-9 cursor-pointer border px-[14px] text-[0.8rem] font-semibold transition-colors duration-150 ${
                    mode === "workloads"
                      ? "border-[#c2d3c4] bg-surface text-green"
                      : "border-transparent bg-transparent text-[#4b5d52] hover:text-ink"
                  }`}
                  onClick={() => setMode("workloads")}
                >
                  Provider workloads
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={mode === "manual"}
                  className={`min-h-9 cursor-pointer border px-[14px] text-[0.8rem] font-semibold transition-colors duration-150 ${
                    mode === "manual"
                      ? "border-[#c2d3c4] bg-surface text-green"
                      : "border-transparent bg-transparent text-[#4b5d52] hover:text-ink"
                  }`}
                  onClick={() => setMode("manual")}
                >
                  Custom manual rates
                </button>
              </div>

              {mode === "workloads" ? (
                <>
                  {initialShareError ? (
                    <p
                      className="mt-4 mb-0 border-l-[3px] border-[#b43e2d] bg-[#fff0ec] px-3 py-2.5 text-[0.82rem] text-[#7b271b]"
                      role="alert"
                    >
                      Could not restore shared optimization plan:{" "}
                      {initialShareError}
                    </p>
                  ) : initialSharedPlan ? (
                    <p
                      className="mt-4 mb-0 border-l-[3px] border-green bg-[#f5faf4] px-3 py-2.5 text-[0.82rem] text-[#244230]"
                      role="status"
                    >
                      Restored shared optimization plan ({initialSharedPlan.entries.length}{" "}
                      {initialSharedPlan.entries.length === 1
                        ? "workload"
                        : "workloads"}
                      ). Costs and savings are recalculated locally from the
                      shared inputs.
                    </p>
                  ) : null}
                  <AiWorkloadIntake onConfirmDraft={handleConfirmIntakeDraft} />
                  <WorkloadEntryForm
                    values={workloadValues}
                    editingId={editingId}
                    errorMessage={workloadError}
                    onFieldChange={handleWorkloadFieldChange}
                    onProviderChange={handleWorkloadProviderChange}
                    onSubmit={handleWorkloadSubmit}
                    onCancelEdit={handleCancelEdit}
                    onReset={handleResetWorkloadForm}
                  />

                  <WorkloadList
                    items={portfolioSummary?.items ?? []}
                    editingId={editingId}
                    formatCurrency={formatCurrency}
                    onEdit={handleEditEntry}
                    onRemove={handleRemoveEntry}
                  />
                  {portfolioSummary ? (
                    <>
                      <OptimizationOpportunityList
                        opportunities={modelOpportunities}
                      />
                      <PromptCachingOpportunityList
                        items={portfolioSummary.items}
                        opportunities={promptCachingOpportunities}
                        values={promptCachingValues}
                        errors={promptCachingErrors}
                        onCachedReadInputChange={handleCachedReadInputChange}
                      />
                      <BatchProcessingOpportunityList
                        items={portfolioSummary.items}
                        opportunities={batchProcessingOpportunities}
                        decisions={batchDecisions}
                        basisErrors={batchBasisErrors}
                        onEligibilityChange={handleBatchEligibilityChange}
                        onEligibilityBasisChange={handleBatchEligibilityBasisChange}
                      />
                      <IntelligentRoutingOpportunityList
                        items={portfolioSummary.items}
                        opportunities={intelligentRoutingOpportunities}
                        values={routingValues}
                        errors={routingErrors}
                        onFieldChange={handleIntelligentRoutingFieldChange}
                      />
                      <CommittedCapacityOpportunityList
                        items={portfolioSummary.items}
                        opportunities={committedCapacityOpportunities}
                        decisions={committedCapacityDecisions}
                        basisErrors={committedCapacityBasisErrors}
                        onEligibilityChange={handleCommittedCapacityEligibilityChange}
                        onEligibilityBasisChange={handleCommittedCapacityBasisChange}
                      />
                      {portfolioCombinedPlan ? (
                        <CombinedOptimizationPlan
                          items={portfolioSummary.items}
                          portfolioPlan={portfolioCombinedPlan}
                          selections={planSelections}
                          modelOpportunitiesByWorkload={
                            modelOpportunitiesByWorkload
                          }
                          promptCachingByWorkload={promptCachingByWorkload}
                          batchByWorkload={batchByWorkload}
                          routingByWorkload={routingByWorkload}
                          committedCapacityByWorkload={
                            committedCapacityByWorkload
                          }
                          onPrimaryChange={handlePlanPrimaryChange}
                          onCommittedCapacityToggle={
                            handlePlanCommittedCapacityToggle
                          }
                        />
                      ) : null}
                    </>
                  ) : null}
                </>
              ) : (
                <form
                  className="mt-7"
                  aria-labelledby="form-title"
                  onSubmit={handleManualSubmit}
                >
                  <fieldset className="m-0 min-w-0 border-0 p-0">
                    <legend className="mb-[13px] w-full border-b border-[#e6ebe6] p-0 pb-[9px] text-[0.88rem] font-[650] text-ink">
                      Monthly token volume
                    </legend>
                    <div className="grid grid-cols-2 gap-4 max-[480px]:grid-cols-1 max-[480px]:gap-3">
                      <NumberField
                        id="inputTokens"
                        label="Input tokens"
                        hint="Prompt and context tokens per month."
                        value={manualValues.inputTokens}
                        step="1"
                        inputMode="numeric"
                        suffix="tokens"
                        onChange={handleManualValueChange}
                      />
                      <NumberField
                        id="outputTokens"
                        label="Output tokens"
                        hint="Generated completion tokens per month."
                        value={manualValues.outputTokens}
                        step="1"
                        inputMode="numeric"
                        suffix="tokens"
                        onChange={handleManualValueChange}
                      />
                    </div>
                  </fieldset>

                  <fieldset className="m-0 mt-[25px] min-w-0 border-0 p-0">
                    <legend className="mb-[13px] w-full border-b border-[#e6ebe6] p-0 pb-[9px] text-[0.88rem] font-[650] text-ink">
                      Provider rates in USD
                    </legend>
                    <div className="grid grid-cols-2 gap-4 max-[480px]:grid-cols-1 max-[480px]:gap-3">
                      <NumberField
                        id="inputPricePerMillion"
                        label="Input price"
                        hint="Your provider's price per 1 million input tokens."
                        value={manualValues.inputPricePerMillion}
                        step="any"
                        inputMode="decimal"
                        prefix="$"
                        suffix="/ 1M"
                        onChange={handleManualValueChange}
                      />
                      <NumberField
                        id="outputPricePerMillion"
                        label="Output price"
                        hint="Your provider's price per 1 million output tokens."
                        value={manualValues.outputPricePerMillion}
                        step="any"
                        inputMode="decimal"
                        prefix="$"
                        suffix="/ 1M"
                        onChange={handleManualValueChange}
                      />
                    </div>
                  </fieldset>

                  {manualError ? (
                    <p
                      className="mt-4 mb-0 border-l-[3px] border-[#b43e2d] bg-[#fff0ec] px-3 py-2.5 text-[0.85rem] text-[#7b271b]"
                      role="alert"
                    >
                      {manualError}
                    </p>
                  ) : null}

                  <div className="mt-[27px] flex items-center gap-[15px] max-[480px]:flex-col max-[480px]:items-stretch max-[480px]:gap-[5px]">
                    <button
                      className="inline-flex min-h-[50px] cursor-pointer items-center justify-center gap-[14px] border border-green bg-green px-[17px] text-[0.86rem] font-[650] text-white transition-[background-color,transform] duration-150 hover:-translate-y-[1px] hover:bg-[#194d34]"
                      type="submit"
                    >
                      Calculate monthly spend
                      <span
                        className="text-[1.15rem] leading-none"
                        aria-hidden="true"
                      >
                        &#8594;
                      </span>
                    </button>
                    <button
                      className="min-h-12 cursor-pointer border-0 bg-transparent px-2 text-[0.84rem] text-[#52645a] underline decoration-[#b7c3ba] underline-offset-4 hover:text-ink max-[480px]:self-start"
                      type="button"
                      onClick={handleManualReset}
                    >
                      Clear inputs
                    </button>
                  </div>
                </form>
              )}
            </section>

            <aside
              className="result-panel-hatch animate-rise-in [animation-delay:130ms] [animation-duration:500ms] relative flex min-w-0 flex-col overflow-hidden bg-[#1b3829] p-[clamp(23px,3vw,34px)] text-[#f8fbf6] max-[680px]:min-h-[380px] max-[480px]:min-h-[360px] max-[480px]:px-5 max-[480px]:py-[23px]"
              aria-labelledby="result-title"
            >
              <div className="relative z-[1] flex items-start justify-between gap-4">
                <div>
                  <p className="mt-0 mb-[7px] font-mono text-[0.68rem] font-semibold tracking-normal text-[#bcd5c1]">
                    {mode === "workloads" ? "PORTFOLIO / USD" : "ESTIMATE / USD"}
                  </p>
                  <h2
                    id="result-title"
                    className="m-0 text-[1.22rem] font-[640] leading-[1.25] tracking-normal text-white"
                  >
                    Monthly spend
                  </h2>
                </div>
                <span className="whitespace-nowrap border border-white/24 px-[7px] py-[5px] font-mono text-[0.62rem] text-[#e2ece4]">
                  MONTHLY
                </span>
              </div>

              <output
                className="relative z-[1] mt-[35px] block font-mono text-[clamp(2.15rem,4vw,3.25rem)] font-[550] leading-[1.08] tracking-normal tabular-nums text-yellow [overflow-wrap:anywhere]"
                aria-live="polite"
                aria-atomic="true"
                aria-describedby="result-description"
              >
                {hasActiveResult
                  ? formatCurrency(activeTotalCost)
                  : mode === "workloads"
                    ? "No workloads"
                    : "Not calculated"}
              </output>
              <p
                className="relative z-[1] mt-[9px] mb-0 min-h-[2.8em] text-[0.8rem] text-[#c5d5c9]"
                id="result-description"
              >
                {mode === "workloads"
                  ? portfolioSummary
                    ? `Estimated monthly spend across ${portfolioSummary.items.length} ${portfolioSummary.items.length === 1 ? "workload" : "workloads"}.`
                    : "Add one or more provider workloads to see your combined monthly spend."
                  : manualResult
                    ? "Estimated cost at the usage and rates you entered."
                    : "Enter all four values to see your monthly estimate."}
              </p>

              <div className="mt-[25px] mb-[18px] h-px bg-white/20" />
              <dl className="relative z-[1] m-0 grid gap-[15px]">
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-[9px] text-[0.83rem] text-[#e6eee8]">
                    <span
                      className="h-2 w-2 rounded-full bg-[#8ed5a4]"
                      aria-hidden="true"
                    />
                    Input tokens
                  </dt>
                  <dd className="m-0 font-mono text-[0.86rem] tabular-nums text-white">
                    {hasActiveResult ? formatCurrency(activeInputCost) : "--"}
                  </dd>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <dt className="flex items-center gap-[9px] text-[0.83rem] text-[#e6eee8]">
                    <span
                      className="h-2 w-2 rounded-full bg-orange"
                      aria-hidden="true"
                    />
                    Output tokens
                  </dt>
                  <dd className="m-0 font-mono text-[0.86rem] tabular-nums text-white">
                    {hasActiveResult ? formatCurrency(activeOutputCost) : "--"}
                  </dd>
                </div>
              </dl>

              <div
                className="relative z-[1] mt-5 flex h-[7px] overflow-hidden bg-white/16"
                aria-hidden="true"
              >
                <span
                  className="bg-[#8ed5a4]"
                  style={{ width: `${inputShare}%` }}
                />
                <span
                  className="bg-orange"
                  style={{ width: `${outputShare}%` }}
                />
              </div>

              {mode === "workloads" ? (
                <dl className="relative z-[1] mt-[18px] mb-0 grid gap-2 border-t border-white/16 pt-[14px]">
                  <div className="flex justify-between gap-3 text-[0.78rem]">
                    <dt className="text-[#c5d5c9]">Total monthly tokens</dt>
                    <dd className="m-0 font-mono tabular-nums text-white">
                      {portfolioSummary
                        ? integerFormatter.format(
                            portfolioSummary.totalInputTokens +
                              portfolioSummary.totalOutputTokens,
                          )
                        : "--"}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3 text-[0.78rem]">
                    <dt className="text-[#c5d5c9]">Total monthly requests</dt>
                    <dd className="m-0 font-mono tabular-nums text-white">
                      {portfolioSummary
                        ? integerFormatter.format(portfolioSummary.totalRequests)
                        : "--"}
                    </dd>
                  </div>
                </dl>
              ) : null}

              {mode === "workloads" && portfolioSummary ? (
                <div className="relative z-[1] mt-4 border-t border-white/16 pt-4">
                  <button
                    type="button"
                    className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center border border-white/30 bg-white/10 px-3 text-[0.8rem] font-semibold text-white transition-colors duration-150 hover:bg-white/20"
                    onClick={handleCopyShareLink}
                  >
                    Copy shareable plan link
                  </button>
                  {shareStatus ? (
                    <p
                      className={`mt-2 mb-0 text-[0.74rem] ${
                        shareStatus.kind === "error"
                          ? "text-[#ffd2c8]"
                          : "text-[#bcd5c1]"
                      }`}
                      role={shareStatus.kind === "error" ? "alert" : "status"}
                    >
                      {shareStatus.message}
                    </p>
                  ) : null}
                </div>
              ) : null}

              <p className="relative z-[1] mt-auto mb-0 pt-[26px] text-[0.73rem] leading-[1.55] text-[#c5d5c9]">
                {mode === "workloads"
                  ? "Based on catalog standard-rate estimates (verified 2026-12-19); conditional pricing scopes may differ. Monthly request volume is metadata only. Caching, batching, retries, and taxes are not included."
                  : "Based only on the values above. Discounts, caching, batching, retries, and taxes are not included."}
              </p>
            </aside>
          </div>

          <section
            className="animate-rise-in [animation-delay:180ms] [animation-duration:550ms] mt-[17px] grid scroll-mt-[22px] grid-cols-[minmax(160px,0.8fr)_repeat(3,minmax(0,1fr))] gap-[22px] border-y border-line bg-white/55 px-[25px] py-6 max-[1120px]:grid-cols-3 max-[680px]:grid-cols-1 max-[680px]:gap-[18px] max-[680px]:p-[22px]"
            id="method"
            aria-labelledby="method-title"
          >
            <div className="max-[1120px]:col-span-full max-[680px]:col-auto">
              <p className="mt-0 mb-[7px] font-mono text-[0.68rem] font-semibold tracking-normal text-green">
                TRANSPARENT BY DESIGN
              </p>
              <h2
                id="method-title"
                className="m-0 max-w-[180px] text-[1.05rem] font-[640] leading-[1.25] tracking-normal max-[1120px]:max-w-none"
              >
                Calculation notes
              </h2>
            </div>
            <div className="flex items-start gap-[11px] max-[680px]:border-t max-[680px]:border-[#e0e6df] max-[680px]:pt-[14px]">
              <span className="font-mono text-[0.7rem] font-semibold text-orange">
                A
              </span>
              <div>
                <h3 className="mt-0 mb-[5px] text-[0.81rem] font-[650]">
                  One fixed formula
                </h3>
                <p className="m-0 text-[0.73rem] leading-[1.5] text-muted">
                  Monthly tokens / 1,000,000 x price per million.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-[11px] max-[680px]:border-t max-[680px]:border-[#e0e6df] max-[680px]:pt-[14px]">
              <span className="font-mono text-[0.7rem] font-semibold text-orange">
                B
              </span>
              <div>
                <h3 className="mt-0 mb-[5px] text-[0.81rem] font-[650]">
                  Verified public rates
                </h3>
                <p className="m-0 text-[0.73rem] leading-[1.5] text-muted">
                  Provider pricing is source-backed, dated, and kept separate
                  from calculation logic.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-[11px] max-[680px]:border-t max-[680px]:border-[#e0e6df] max-[680px]:pt-[14px]">
              <span className="font-mono text-[0.7rem] font-semibold text-orange">
                C
              </span>
              <div>
                <h3 className="mt-0 mb-[5px] text-[0.81rem] font-[650]">
                  No double-counting
                </h3>
                <p className="m-0 text-[0.73rem] leading-[1.5] text-muted">
                  Monthly request volume never multiplies already-monthly token
                  totals.
                </p>
              </div>
            </div>
          </section>

          <footer className="flex justify-between gap-4 pt-[19px] font-mono text-[0.62rem] font-semibold tracking-normal text-[#78867d] max-[480px]:flex-col max-[480px]:gap-1.5">
            <span>TOKENPILOT / ESTIMATOR 01</span>
            <span>LOCAL, DETERMINISTIC, TRACEABLE</span>
          </footer>
        </main>
      </div>
    </div>
  );
}
