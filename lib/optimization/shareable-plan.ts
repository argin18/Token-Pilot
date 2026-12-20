import type { Metadata } from "next";
import { z } from "zod";

import { calculatePortfolioCost } from "../calculations/workload-cost.ts";
import { workloadEntrySchema, type WorkloadEntry } from "../validation/workload.ts";
import {
  evaluateBatchProcessingOpportunity,
  supportsReliableBatchProcessing,
} from "./evaluate-batch-processing.ts";
import { evaluatePortfolioCombinedPlan } from "./evaluate-combined-plan.ts";
import { evaluateCommittedCapacityOpportunity } from "./evaluate-committed-capacity.ts";
import {
  evaluateIntelligentRoutingOpportunity,
  parseOptionalRoutedSharePercent,
  supportsReliableIntelligentRouting,
} from "./evaluate-intelligent-routing.ts";
import { evaluateModelCostOpportunities } from "./evaluate-model-cost.ts";
import {
  evaluatePromptCachingOpportunity,
  parseOptionalCachedReadInput,
  supportsReliablePromptCaching,
} from "./evaluate-prompt-caching.ts";
import { formatExactMoney } from "./format-money.ts";
import type {
  BatchProcessingFormValues,
  CommittedCapacityFormValues,
  ExactRatio,
  IntelligentRoutingFormValues,
  OptimizationOpportunity,
  PortfolioCombinedPlanResult,
  PromptCachingFormValues,
  WorkloadPlanSelection,
} from "./types.ts";

export const SHAREABLE_PLAN_VERSION = 1 as const;
export const MAX_SHAREABLE_PLAN_ENCODED_LENGTH = 16_384;
export const MAX_SHAREABLE_PLAN_JSON_BYTES = 16_384;
export const MAX_SHAREABLE_PLAN_WORKLOADS = 25;

const BASE64URL_PATTERN = /^[A-Za-z0-9_-]+$/;
const WORKLOAD_ID_NUMBER_PATTERN = /^workload-(\d+)$/;

const eligibilityValueSchema = z.enum(["", "eligible", "ineligible", "unknown"]);

const committedCapacityFormValuesSchema = z
  .object({
    eligibility: eligibilityValueSchema,
    eligibilityBasis: z.string().max(1_000),
  })
  .strict();

const promptCachingFormValuesSchema = z
  .object({
    monthlyCachedReadInputTokens: z.string().max(32),
  })
  .strict();

const batchFormValuesSchema = z
  .object({
    eligibility: eligibilityValueSchema,
    eligibilityBasis: z.string().max(1_000),
  })
  .strict();

const intelligentRoutingFormValuesSchema = z
  .object({
    eligibility: eligibilityValueSchema,
    eligibilityBasis: z.string().max(1_000),
    targetModelId: z.string().max(128),
    routedSharePercent: z.string().max(16),
  })
  .strict();

const primarySelectionSchema = z.discriminatedUnion("strategy", [
  z
    .object({
      strategy: z.literal("model_cost"),
      candidateModelId: z.string().trim().min(1).max(128),
    })
    .strict(),
  z.object({ strategy: z.literal("prompt_caching") }).strict(),
  z.object({ strategy: z.literal("batch") }).strict(),
  z.object({ strategy: z.literal("intelligent_routing") }).strict(),
]);

const workloadPlanSelectionSchema = z
  .object({
    workloadId: z.string().trim().min(1).max(64),
    primary: primarySelectionSchema.nullable(),
    includeCommittedCapacity: z.boolean(),
  })
  .strict();

export const shareablePlanPayloadSchema = z
  .object({
    v: z.literal(SHAREABLE_PLAN_VERSION),
    entries: z
      .array(workloadEntrySchema)
      .min(1, "At least one workload is required to share a plan.")
      .max(
        MAX_SHAREABLE_PLAN_WORKLOADS,
        `Shared plans support at most ${MAX_SHAREABLE_PLAN_WORKLOADS} workloads.`,
      ),
    committedCapacityDecisions: z
      .record(z.string().min(1), committedCapacityFormValuesSchema)
      .optional(),
    promptCachingValues: z
      .record(z.string().min(1), promptCachingFormValuesSchema)
      .optional(),
    batchDecisions: z
      .record(z.string().min(1), batchFormValuesSchema)
      .optional(),
    routingValues: z
      .record(z.string().min(1), intelligentRoutingFormValuesSchema)
      .optional(),
    planSelections: z
      .record(z.string().min(1), workloadPlanSelectionSchema)
      .optional(),
  })
  .strict()
  .superRefine((payload, ctx) => {
    const entryIds = new Set<string>();
    for (const [index, entry] of payload.entries.entries()) {
      if (entryIds.has(entry.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["entries", index, "id"],
          message: "Workload IDs in a shared plan must be unique.",
        });
      }
      entryIds.add(entry.id);
    }

    const recordMaps: readonly [
      string,
      Record<string, unknown> | undefined,
    ][] = [
      ["committedCapacityDecisions", payload.committedCapacityDecisions],
      ["promptCachingValues", payload.promptCachingValues],
      ["batchDecisions", payload.batchDecisions],
      ["routingValues", payload.routingValues],
      ["planSelections", payload.planSelections],
    ];

    for (const [fieldName, map] of recordMaps) {
      if (!map) {
        continue;
      }
      for (const key of Object.keys(map)) {
        if (!entryIds.has(key)) {
          ctx.addIssue({
            code: "custom",
            path: [fieldName, key],
            message: `Selection key '${key}' does not match any workload in the shared plan.`,
          });
        }
      }
    }

    if (payload.planSelections) {
      for (const [key, selection] of Object.entries(payload.planSelections)) {
        if (selection.workloadId !== key) {
          ctx.addIssue({
            code: "custom",
            path: ["planSelections", key, "workloadId"],
            message: "Plan selection workloadId must match its key.",
          });
        }
      }
    }
  });

export type ShareablePlanState = {
  entries: WorkloadEntry[];
  committedCapacityDecisions: Record<string, CommittedCapacityFormValues>;
  promptCachingValues: Record<string, PromptCachingFormValues>;
  batchDecisions: Record<string, BatchProcessingFormValues>;
  routingValues: Record<string, IntelligentRoutingFormValues>;
  planSelections: Record<string, WorkloadPlanSelection>;
};

function encodeBase64Url(bytes: Uint8Array): string {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes)
      .toString("base64")
      .replace(/\+/g, "-")
      .replace(/\//g, "_")
      .replace(/=+$/g, "");
  }

  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function decodeBase64Url(encoded: string): Uint8Array {
  const paddedLength =
    encoded.length % 4 === 0 ? 0 : 4 - (encoded.length % 4);
  const base64 =
    encoded.replace(/-/g, "+").replace(/_/g, "/") + "=".repeat(paddedLength);

  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(base64, "base64"));
  }

  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function compactRecord<T>(
  record: Readonly<Record<string, T>>,
  keep: (value: T) => boolean,
): Record<string, T> | undefined {
  const result: Record<string, T> = {};
  for (const [key, value] of Object.entries(record)) {
    if (keep(value)) {
      result[key] = value;
    }
  }
  return Object.keys(result).length > 0 ? result : undefined;
}

export function encodeShareablePlan(
  state: ShareablePlanState,
): { ok: true; encoded: string } | { ok: false; error: string } {
  const candidatePayload = {
    v: SHAREABLE_PLAN_VERSION,
    entries: state.entries,
    committedCapacityDecisions: compactRecord(
      state.committedCapacityDecisions,
      (value) =>
        value.eligibility !== "" || value.eligibilityBasis.trim().length > 0,
    ),
    promptCachingValues: compactRecord(
      state.promptCachingValues,
      (value) => value.monthlyCachedReadInputTokens.trim().length > 0,
    ),
    batchDecisions: compactRecord(
      state.batchDecisions,
      (value) =>
        value.eligibility !== "" || value.eligibilityBasis.trim().length > 0,
    ),
    routingValues: compactRecord(
      state.routingValues,
      (value) =>
        value.eligibility !== "" ||
        value.eligibilityBasis.trim().length > 0 ||
        value.targetModelId !== "" ||
        value.routedSharePercent.trim().length > 0,
    ),
    planSelections: compactRecord(
      state.planSelections,
      (value) => value.primary !== null || value.includeCommittedCapacity,
    ),
  };

  const parsed = shareablePlanPayloadSchema.safeParse(candidatePayload);
  if (!parsed.success) {
    return {
      ok: false,
      error:
        parsed.error.issues[0]?.message ??
        "Unable to encode the current optimization plan.",
    };
  }

  const jsonBytes = new TextEncoder().encode(JSON.stringify(parsed.data));
  if (jsonBytes.length > MAX_SHAREABLE_PLAN_JSON_BYTES) {
    return {
      ok: false,
      error:
        "Shared plan exceeds the maximum payload size limit. Reduce workloads or shorten eligibility notes.",
    };
  }

  const encoded = encodeBase64Url(jsonBytes);
  if (encoded.length > MAX_SHAREABLE_PLAN_ENCODED_LENGTH) {
    return {
      ok: false,
      error:
        "Shared plan exceeds the maximum URL size limit. Reduce workloads or shorten eligibility notes.",
    };
  }

  return { ok: true, encoded };
}

export function buildShareablePlanUrl(
  baseUrl: string,
  state: ShareablePlanState,
): { ok: true; url: string } | { ok: false; error: string } {
  const encodedResult = encodeShareablePlan(state);
  if (!encodedResult.ok) {
    return encodedResult;
  }

  const url = new URL("/", baseUrl);
  url.searchParams.set("plan", encodedResult.encoded);
  return { ok: true, url: url.toString() };
}

export function decodeShareablePlan(
  encoded: string,
): { ok: true; plan: ShareablePlanState } | { ok: false; error: string } {
  if (typeof encoded !== "string" || encoded.trim().length === 0) {
    return { ok: false, error: "Shared plan parameter is empty." };
  }

  if (encoded.length > MAX_SHAREABLE_PLAN_ENCODED_LENGTH) {
    return {
      ok: false,
      error: "Shared plan URL exceeds the maximum allowed payload size.",
    };
  }

  if (!BASE64URL_PATTERN.test(encoded)) {
    return { ok: false, error: "Shared plan URL is malformed." };
  }

  let rawJson: string;
  try {
    const bytes = decodeBase64Url(encoded);
    if (bytes.length > MAX_SHAREABLE_PLAN_JSON_BYTES) {
      return {
        ok: false,
        error: "Shared plan payload exceeds the maximum allowed size.",
      };
    }
    rawJson = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return { ok: false, error: "Shared plan URL could not be decoded." };
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawJson);
  } catch {
    return { ok: false, error: "Shared plan payload is not valid JSON." };
  }

  if (
    !parsedJson ||
    typeof parsedJson !== "object" ||
    Array.isArray(parsedJson)
  ) {
    return { ok: false, error: "Shared plan payload has an invalid structure." };
  }

  const version = (parsedJson as { v?: unknown }).v;
  if (version !== SHAREABLE_PLAN_VERSION) {
    return {
      ok: false,
      error: `Unsupported shared plan version (${String(version ?? "missing")}).`,
    };
  }

  const validated = shareablePlanPayloadSchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      ok: false,
      error:
        validated.error.issues[0]?.message ??
        "Shared plan payload failed validation.",
    };
  }

  return {
    ok: true,
    plan: {
      entries: validated.data.entries,
      committedCapacityDecisions:
        validated.data.committedCapacityDecisions ?? {},
      promptCachingValues: validated.data.promptCachingValues ?? {},
      batchDecisions: validated.data.batchDecisions ?? {},
      routingValues: validated.data.routingValues ?? {},
      planSelections: validated.data.planSelections ?? {},
    },
  };
}

export function getNextWorkloadIdNumber(
  entries: readonly WorkloadEntry[],
): number {
  let maxId = 0;
  for (const entry of entries) {
    const match = WORKLOAD_ID_NUMBER_PATTERN.exec(entry.id);
    if (match) {
      const numeric = Number.parseInt(match[1], 10);
      if (Number.isSafeInteger(numeric) && numeric > maxId) {
        maxId = numeric;
      }
    }
  }
  return maxId + 1;
}

export function recalculateShareablePlan(
  plan: ShareablePlanState,
): PortfolioCombinedPlanResult {
  const portfolio = calculatePortfolioCost(plan.entries);

  const items = portfolio.items.map((item) => {
    const id = item.entry.id;
    const modelOpportunities: readonly OptimizationOpportunity[] =
      evaluateModelCostOpportunities({ workload: item.entry });

    const committedDecision = plan.committedCapacityDecisions[id];
    let committedCapacityOpportunity;
    try {
      committedCapacityOpportunity = evaluateCommittedCapacityOpportunity({
        workload: item.entry,
        eligibility: committedDecision?.eligibility || undefined,
        eligibilityBasis:
          committedDecision?.eligibilityBasis === ""
            ? undefined
            : committedDecision?.eligibilityBasis,
      });
    } catch {
      committedCapacityOpportunity = undefined;
    }

    const cachingValue = plan.promptCachingValues[id];
    let promptCachingOpportunity;
    try {
      promptCachingOpportunity = evaluatePromptCachingOpportunity({
        workload: item.entry,
        monthlyCachedReadInputTokens: supportsReliablePromptCaching(item.model)
          ? parseOptionalCachedReadInput(
              cachingValue?.monthlyCachedReadInputTokens ?? "",
            )
          : undefined,
      });
    } catch {
      promptCachingOpportunity = undefined;
    }

    const batchDecision = plan.batchDecisions[id];
    const supportsBatch = supportsReliableBatchProcessing(item.model);
    let batchOpportunity;
    try {
      batchOpportunity = evaluateBatchProcessingOpportunity({
        workload: item.entry,
        eligibility: supportsBatch
          ? batchDecision?.eligibility || undefined
          : undefined,
        eligibilityBasis:
          supportsBatch && batchDecision?.eligibilityBasis !== ""
            ? batchDecision?.eligibilityBasis
            : undefined,
      });
    } catch {
      batchOpportunity = undefined;
    }

    const routingValue = plan.routingValues[id];
    const supportsRouting = supportsReliableIntelligentRouting(item.model);
    let routingOpportunity;
    try {
      routingOpportunity = evaluateIntelligentRoutingOpportunity({
        workload: item.entry,
        eligibility: supportsRouting
          ? routingValue?.eligibility || undefined
          : undefined,
        eligibilityBasis:
          supportsRouting && routingValue?.eligibilityBasis !== ""
            ? routingValue?.eligibilityBasis
            : undefined,
        targetModelId:
          supportsRouting && routingValue?.targetModelId !== ""
            ? routingValue?.targetModelId
            : undefined,
        routedSharePercent: supportsRouting
          ? parseOptionalRoutedSharePercent(
              routingValue?.routedSharePercent ?? "",
            )
          : undefined,
      });
    } catch {
      routingOpportunity = undefined;
    }

    return {
      workload: item.entry,
      selection: plan.planSelections[id],
      modelOpportunities,
      promptCachingOpportunity,
      batchOpportunity,
      routingOpportunity,
      committedCapacityOpportunity,
    };
  });

  return evaluatePortfolioCombinedPlan(items);
}

function formatExactPercent(value: ExactRatio | null): string {
  if (value === null) {
    return "N/A";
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

export const SHAREABLE_PLAN_OG_IMAGE_URL =
  "https://token-pilot-two.vercel.app/og-image.png";

const SHAREABLE_PLAN_OG_IMAGE = {
  url: SHAREABLE_PLAN_OG_IMAGE_URL,
  width: 1200,
  height: 630,
  alt: "TokenPilot — Deterministic LLM Spend & Optimization",
};

function buildSocialMetadata(title: string, description: string): Metadata {
  return {
    title,
    description,
    openGraph: {
      title,
      description,
      type: "website",
      images: [SHAREABLE_PLAN_OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [SHAREABLE_PLAN_OG_IMAGE_URL],
    },
  };
}

export const DEFAULT_ESTIMATOR_METADATA: Metadata = buildSocialMetadata(
  "Cost Estimator | TokenPilot",
  "Estimate your monthly LLM API costs, compare six AI providers, and explore potential savings through model optimization, prompt caching, batch processing, and intelligent routing.",
);

export function buildShareablePlanMetadata(
  planParam?: string | string[],
): Metadata {
  const rawPlan = Array.isArray(planParam) ? planParam[0] : planParam;
  if (!rawPlan || rawPlan.trim().length === 0) {
    return DEFAULT_ESTIMATOR_METADATA;
  }

  const decoded = decodeShareablePlan(rawPlan);
  if (!decoded.ok) {
    return buildSocialMetadata(
      "Invalid Shared Plan | TokenPilot",
      "This shared optimization plan link is invalid, unsupported, or exceeds the allowed size limit.",
    );
  }

  const recalculated = recalculateShareablePlan(decoded.plan);
  const count = recalculated.workloads.length;
  const baseline = formatExactMoney(recalculated.totalBaselineMonthlyCost);
  const projected = formatExactMoney(recalculated.totalProjectedMonthlyCost);
  const monthlySavings = formatExactMoney(recalculated.totalMonthlySavings);
  const savingsPct = formatExactPercent(recalculated.totalSavingsPercent);

  const title = `Shared Optimization Plan (${count} ${count === 1 ? "workload" : "workloads"}) | TokenPilot`;
  const description =
    `Estimated baseline: ${baseline}/mo -> Projected: ${projected}/mo ` +
    `(potential savings: ${monthlySavings}/mo, ${savingsPct}; illustrative estimates only, not guaranteed).`;

  return buildSocialMetadata(title, description);
}
