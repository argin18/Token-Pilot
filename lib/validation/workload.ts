import { z } from "zod";

import { getModelById, type ProviderId } from "../pricing/models.ts";

export const WORKLOAD_TASK_TYPES = [
  { id: "chat_support", label: "Customer support & chat" },
  { id: "code_generation", label: "Code generation & review" },
  { id: "summarization", label: "Document summarization" },
  { id: "classification_extraction", label: "Classification & extraction" },
  { id: "reasoning_analysis", label: "Complex reasoning & analysis" },
  { id: "rag_qa", label: "Knowledge base / RAG Q&A" },
  { id: "other", label: "Other workload" },
] as const;

export type WorkloadTaskType = (typeof WORKLOAD_TASK_TYPES)[number]["id"];

export type WorkloadEntryFormValues = {
  provider: string;
  modelId: string;
  taskType: string;
  monthlyInputTokens: string;
  monthlyOutputTokens: string;
  monthlyRequests: string;
};

const STRICT_NON_NEGATIVE_INTEGER_PATTERN =
  /^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

const providerIdSchema = z.enum([
  "openai",
  "anthropic",
  "google_gemini",
  "mistral",
  "deepseek",
  "groq",
]);

const taskTypeSchema = z.enum([
  "chat_support",
  "code_generation",
  "summarization",
  "classification_extraction",
  "reasoning_analysis",
  "rag_qa",
  "other",
]);

const safeNonNegativeIntegerSchema = z
  .number({
    error: "Value must be a whole, non-negative number.",
  })
  .refine((value) => Number.isSafeInteger(value) && value >= 0, {
    message: "Value must be a whole, non-negative safe integer.",
  });

export const workloadEntrySchema = z
  .object({
    id: z.string().trim().min(1, "Workload entry ID is required."),
    provider: providerIdSchema,
    modelId: z.string().trim().min(1, "Select a model."),
    taskType: taskTypeSchema,
    monthlyInputTokens: safeNonNegativeIntegerSchema,
    monthlyOutputTokens: safeNonNegativeIntegerSchema,
    monthlyRequests: safeNonNegativeIntegerSchema,
  })
  .superRefine((entry, ctx) => {
    const model = getModelById(entry.modelId);
    if (!model) {
      ctx.addIssue({
        code: "custom",
        path: ["modelId"],
        message: "Selected model was not found in the pricing catalog.",
      });
      return;
    }

    if (model.provider !== entry.provider) {
      ctx.addIssue({
        code: "custom",
        path: ["modelId"],
        message: "Selected model does not belong to the chosen provider.",
      });
    }
  });

export type WorkloadEntry = z.infer<typeof workloadEntrySchema>;

export const workloadListSchema = z.array(workloadEntrySchema);

function parseIntegerField(raw: unknown, label: string): number {
  if (typeof raw !== "string") {
    throw new RangeError(`${label} is required.`);
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new RangeError(`${label} is required.`);
  }

  if (!STRICT_NON_NEGATIVE_INTEGER_PATTERN.test(trimmed)) {
    throw new RangeError(`${label} must be a whole, non-negative number.`);
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 0) {
    throw new RangeError(
      `${label} must be a whole, non-negative safe integer.`,
    );
  }

  return parsed === 0 ? 0 : parsed;
}

export function parseWorkloadEntryForm(
  values: WorkloadEntryFormValues,
  id: string,
): WorkloadEntry {
  if (!values || typeof values !== "object") {
    throw new RangeError("Workload inputs are required.");
  }

  const monthlyInputTokens = parseIntegerField(
    values.monthlyInputTokens,
    "Monthly input tokens",
  );
  const monthlyOutputTokens = parseIntegerField(
    values.monthlyOutputTokens,
    "Monthly output tokens",
  );
  const monthlyRequests = parseIntegerField(
    values.monthlyRequests,
    "Monthly requests",
  );

  const result = workloadEntrySchema.safeParse({
    id,
    provider: values.provider as ProviderId,
    modelId: values.modelId,
    taskType: values.taskType as WorkloadTaskType,
    monthlyInputTokens,
    monthlyOutputTokens,
    monthlyRequests,
  });

  if (!result.success) {
    const firstIssue = result.error.issues[0];
    throw new RangeError(firstIssue?.message ?? "Invalid workload entry.");
  }

  return result.data;
}

export function getTaskTypeLabel(taskType: WorkloadTaskType): string {
  return (
    WORKLOAD_TASK_TYPES.find((item) => item.id === taskType)?.label ?? taskType
  );
}
