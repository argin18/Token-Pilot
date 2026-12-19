import { z } from "zod";

import {
  MODEL_CATALOG,
  PROVIDERS,
  getModelsByProvider,
  getModelById,
  type ProviderId,
} from "../pricing/models.ts";
import {
  WORKLOAD_TASK_TYPES,
  workloadEntrySchema,
  type WorkloadEntryFormValues,
  type WorkloadTaskType,
} from "./workload.ts";

export const INTAKE_DESCRIPTION_MIN_LENGTH = 10;
export const INTAKE_DESCRIPTION_MAX_LENGTH = 4000;
export const INTAKE_MAX_WORKLOADS = 12;
export const INTAKE_MAX_ISSUES_PER_DRAFT = 12;
export const INTAKE_MAX_ASSUMPTIONS_PER_DRAFT = 12;
export const INTAKE_MAX_SUMMARY_ISSUES = 12;
export const INTAKE_MAX_MODEL_NAME_LENGTH = 160;
export const INTAKE_MAX_NOTE_LENGTH = 240;

export const INTAKE_PROVIDER_IDS = PROVIDERS.map((provider) => provider.id) as [
  ProviderId,
  ...ProviderId[],
];
export const INTAKE_TASK_TYPE_IDS = WORKLOAD_TASK_TYPES.map((task) => task.id) as [
  WorkloadTaskType,
  ...WorkloadTaskType[],
];
export const INTAKE_TOKEN_BASIS_IDS = [
  "monthly_total",
  "per_request",
  "combined_total",
  "unspecified",
] as const;

export const intakeRequestSchema = z.object({
  description: z
    .string({
      error: "Workload description is required.",
    })
    .trim()
    .min(
      INTAKE_DESCRIPTION_MIN_LENGTH,
      `Describe your workload in at least ${INTAKE_DESCRIPTION_MIN_LENGTH} characters.`,
    )
    .max(
      INTAKE_DESCRIPTION_MAX_LENGTH,
      `Workload description must be at most ${INTAKE_DESCRIPTION_MAX_LENGTH} characters.`,
    ),
});

export type IntakeRequest = z.infer<typeof intakeRequestSchema>;

const providerIdSchema = z.enum(INTAKE_PROVIDER_IDS);

const taskTypeSchema = z.enum(INTAKE_TASK_TYPE_IDS);

const tokenBasisSchema = z.enum(INTAKE_TOKEN_BASIS_IDS);

export const aiRawWorkloadSchema = z
  .object({
    provider: providerIdSchema.nullable(),
    modelId: z.string().trim().min(1).max(INTAKE_MAX_MODEL_NAME_LENGTH).nullable(),
    mentionedModel: z
      .string()
      .trim()
      .min(1)
      .max(INTAKE_MAX_MODEL_NAME_LENGTH)
      .nullable(),
    taskType: taskTypeSchema.nullable(),
    monthlyInputTokens: z.number().nullable(),
    monthlyOutputTokens: z.number().nullable(),
    monthlyRequests: z.number().nullable(),
    tokenBasis: tokenBasisSchema,
    issues: z
      .array(z.string().trim().min(1).max(INTAKE_MAX_NOTE_LENGTH))
      .max(INTAKE_MAX_ISSUES_PER_DRAFT),
    assumptions: z
      .array(z.string().trim().min(1).max(INTAKE_MAX_NOTE_LENGTH))
      .max(INTAKE_MAX_ASSUMPTIONS_PER_DRAFT),
  })
  .strict();

export const aiRawExtractionSchema = z
  .object({
    workloads: z.array(aiRawWorkloadSchema).max(INTAKE_MAX_WORKLOADS),
    summaryIssues: z
      .array(z.string().trim().min(1).max(INTAKE_MAX_NOTE_LENGTH))
      .max(INTAKE_MAX_SUMMARY_ISSUES),
  })
  .strict();

export type AiRawWorkload = z.infer<typeof aiRawWorkloadSchema>;
export type AiRawExtraction = z.infer<typeof aiRawExtractionSchema>;

export type ExtractedWorkloadDraft = {
  draftId: string;
  provider: ProviderId | null;
  modelId: string | null;
  mentionedModel: string | null;
  taskType: WorkloadTaskType | null;
  monthlyInputTokens: number | null;
  monthlyOutputTokens: number | null;
  monthlyRequests: number | null;
  issues: string[];
  assumptions: string[];
};

export type IntakeExtractionResult = {
  status: "extracted" | "needs_clarification";
  drafts: ExtractedWorkloadDraft[];
  summaryIssues: string[];
};

export function createDraftFormValues(
  draft: ExtractedWorkloadDraft,
): WorkloadEntryFormValues {
  const provider = draft.provider ?? PROVIDERS[0].id;
  const providerModels = getModelsByProvider(provider);
  const selectedModel =
    draft.modelId !== null &&
    providerModels.some((model) => model.id === draft.modelId)
    ? draft.modelId
    : (providerModels[0]?.id ?? "");

  return {
    provider,
    modelId: selectedModel,
    taskType: draft.taskType ?? WORKLOAD_TASK_TYPES[0].id,
    monthlyInputTokens:
      draft.monthlyInputTokens === null ? "" : String(draft.monthlyInputTokens),
    monthlyOutputTokens:
      draft.monthlyOutputTokens === null
        ? ""
        : String(draft.monthlyOutputTokens),
    monthlyRequests:
      draft.monthlyRequests === null ? "" : String(draft.monthlyRequests),
  };
}

function uniqueNonEmptyStrings(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const item of values) {
    const trimmed = item.trim();
    if (trimmed.length > 0 && !seen.has(trimmed)) {
      seen.add(trimmed);
      result.push(trimmed);
    }
  }
  return result;
}

function normalizeSafeIntegerOrNull(
  value: number | null,
  fieldLabel: string,
  issues: string[],
): number | null {
  if (value === null) {
    return null;
  }

  if (!Number.isSafeInteger(value) || value < 0) {
    issues.push(
      `${fieldLabel} must be a whole, non-negative number; please enter the confirmed monthly count.`,
    );
    return null;
  }

  return value === 0 ? 0 : value;
}

export function validateExtractedDrafts(
  rawExtraction: AiRawExtraction,
): IntakeExtractionResult {
  const parsedRaw = aiRawExtractionSchema.parse(rawExtraction);
  const summaryIssues = uniqueNonEmptyStrings(parsedRaw.summaryIssues);

  const drafts: ExtractedWorkloadDraft[] = parsedRaw.workloads.map(
    (raw, index) => {
      const issues = [...raw.issues];
      const assumptions = [...raw.assumptions];

      let provider: ProviderId | null = raw.provider;
      let modelId: string | null = raw.modelId;
      let mentionedModel: string | null = raw.mentionedModel;

      if (modelId !== null) {
        const catalogModel = getModelById(modelId);
        if (!catalogModel) {
          mentionedModel = mentionedModel ?? modelId;
          modelId = null;
          issues.push(
            `Model "${mentionedModel}" is not in the active verified catalog. Select a supported model before adding.`,
          );
        } else if (provider !== null && catalogModel.provider !== provider) {
          mentionedModel = mentionedModel ?? catalogModel.name;
          modelId = null;
          issues.push(
            `Extracted model "${catalogModel.name}" does not belong to provider "${provider}". Confirm the provider and model.`,
          );
        } else if (provider === null) {
          provider = catalogModel.provider;
        }
      } else if (mentionedModel !== null) {
        issues.push(
          `Model "${mentionedModel}" could not be matched to an active verified catalog model. Select a supported model before adding.`,
        );
      } else {
        issues.push("Model was not specified. Select a verified model.");
      }

      if (provider === null) {
        issues.push(
          `AI provider could not be determined. Choose from ${PROVIDERS.map((item) => item.name).join(", ")}.`,
        );
      }

      let monthlyInputTokens: number | null = normalizeSafeIntegerOrNull(
        raw.monthlyInputTokens,
        "Monthly input tokens",
        issues,
      );
      let monthlyOutputTokens: number | null = normalizeSafeIntegerOrNull(
        raw.monthlyOutputTokens,
        "Monthly output tokens",
        issues,
      );
      const monthlyRequests = normalizeSafeIntegerOrNull(
        raw.monthlyRequests,
        "Monthly requests",
        issues,
      );

      if (raw.tokenBasis === "per_request") {
        monthlyInputTokens = null;
        monthlyOutputTokens = null;
        issues.push(
          "Token counts were described per request rather than as monthly totals. Confirm and enter monthly input and output token totals.",
        );
      } else if (raw.tokenBasis === "combined_total") {
        monthlyInputTokens = null;
        monthlyOutputTokens = null;
        issues.push(
          "A combined token total was provided without an input/output split. Enter monthly input and output tokens separately.",
        );
      } else {
        if (monthlyInputTokens === null) {
          issues.push("Monthly input tokens were not specified.");
        }
        if (monthlyOutputTokens === null) {
          issues.push("Monthly output tokens were not specified.");
        }
      }

      if (monthlyRequests === null) {
        issues.push("Monthly request volume was not specified.");
      }

      const taskType: WorkloadTaskType | null = raw.taskType;
      if (taskType === null) {
        issues.push(
          `Workload task type was not specified. Choose from ${WORKLOAD_TASK_TYPES.map((item) => item.label).join(", ")}.`,
        );
      }

      const dedupedIssues = uniqueNonEmptyStrings(issues);
      const dedupedAssumptions = uniqueNonEmptyStrings(assumptions);

      if (
        dedupedIssues.length === 0 &&
        provider !== null &&
        modelId !== null &&
        taskType !== null &&
        monthlyInputTokens !== null &&
        monthlyOutputTokens !== null &&
        monthlyRequests !== null
      ) {
        const entryCheck = workloadEntrySchema.safeParse({
          id: `draft-${index + 1}`,
          provider,
          modelId,
          taskType,
          monthlyInputTokens,
          monthlyOutputTokens,
          monthlyRequests,
        });

        if (!entryCheck.success) {
          for (const issue of entryCheck.error.issues) {
            dedupedIssues.push(issue.message);
          }
        }
      }

      return {
        draftId: `draft-${index + 1}`,
        provider,
        modelId,
        mentionedModel,
        taskType,
        monthlyInputTokens,
        monthlyOutputTokens,
        monthlyRequests,
        issues: uniqueNonEmptyStrings(dedupedIssues),
        assumptions: dedupedAssumptions,
      };
    },
  );

  if (drafts.length === 0 && summaryIssues.length === 0) {
    summaryIssues.push(
      "No workload entries could be extracted from the description. Provide the provider, model, task, monthly tokens, and monthly requests.",
    );
  }

  const hasIssues =
    summaryIssues.length > 0 ||
    drafts.length === 0 ||
    drafts.some((draft) => draft.issues.length > 0);

  return {
    status: hasIssues ? "needs_clarification" : "extracted",
    drafts,
    summaryIssues,
  };
}

export function getCatalogPromptReference(): string {
  const providerList = PROVIDERS.map((p) => `${p.id} (${p.name})`).join(", ");
  const modelLines = MODEL_CATALOG.map(
    (model) =>
      `- ${model.id} | provider: ${model.provider} | name: ${model.name} | apiModelId: ${model.apiModelId} | tier: ${model.tier}`,
  ).join("\n");
  const taskList = WORKLOAD_TASK_TYPES.map(
    (task) => `${task.id} (${task.label})`,
  ).join(", ");

  return [
    `Allowed provider IDs: ${providerList}`,
    `Allowed taskType IDs: ${taskList}`,
    "Active verified catalog models (only emit one of these exact modelId values if unambiguous):",
    modelLines,
  ].join("\n");
}
