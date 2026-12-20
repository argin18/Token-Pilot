import { z } from "zod";

import { workloadEntrySchema } from "../validation/workload.ts";

const safeNonNegativeIntegerSchema = z
  .number({ error: "Value must be a whole, non-negative number." })
  .refine((value) => Number.isSafeInteger(value) && value >= 0, {
    message: "Value must be a whole, non-negative safe integer.",
  });

export const optimizationInputSchema = z
  .object({
    workload: workloadEntrySchema,
    candidateModelIds: z
      .array(z.string().trim().min(1, "Candidate model ID is required."))
      .optional(),
  })
  .strict()
  .superRefine((input, ctx) => {
    const seenModelIds = new Set<string>();
    for (const [index, modelId] of (input.candidateModelIds ?? []).entries()) {
      if (seenModelIds.has(modelId)) {
        ctx.addIssue({
          code: "custom",
          path: ["candidateModelIds", index],
          message: "Candidate model IDs must be unique.",
        });
      }
      seenModelIds.add(modelId);
    }
  });

export const committedCapacityInputSchema = z
  .object({
    workload: workloadEntrySchema,
    eligibility: z.enum(["eligible", "ineligible", "unknown"]).optional(),
    eligibilityBasis: z
      .string()
      .trim()
      .min(1, "Eligibility basis cannot be empty when provided.")
      .optional(),
  })
  .strict();

export const promptCachingInputSchema = z
  .object({
    workload: workloadEntrySchema,
    monthlyCachedReadInputTokens: safeNonNegativeIntegerSchema.optional(),
  })
  .strict()
  .superRefine((input, ctx) => {
    if (
      input.monthlyCachedReadInputTokens === undefined ||
      !Number.isSafeInteger(input.monthlyCachedReadInputTokens) ||
      !Number.isSafeInteger(input.workload.monthlyInputTokens)
    ) {
      return;
    }

    if (
      BigInt(input.monthlyCachedReadInputTokens) >
      BigInt(input.workload.monthlyInputTokens)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["monthlyCachedReadInputTokens"],
        message: "Cached-read input tokens cannot exceed monthly input tokens.",
      });
    }
  });

export const batchProcessingInputSchema = z
  .object({
    workload: workloadEntrySchema,
    eligibility: z.enum(["eligible", "ineligible", "unknown"]).optional(),
    eligibilityBasis: z
      .string()
      .trim()
      .min(1, "Eligibility basis cannot be empty when provided.")
      .optional(),
  })
  .strict();

const routedSharePercentSchema = z
  .number({ error: "Routed traffic share must be a whole number from 0 to 99." })
  .refine(
    (value) => Number.isSafeInteger(value) && value >= 0 && value <= 99,
    {
      message:
        "Routed traffic share must be a whole integer between 0 and 99 (use Model Cost Comparison for 100% model migration).",
    },
  );

export const intelligentRoutingInputSchema = z
  .object({
    workload: workloadEntrySchema,
    eligibility: z.enum(["eligible", "ineligible", "unknown"]).optional(),
    eligibilityBasis: z
      .string()
      .trim()
      .min(1, "Eligibility basis cannot be empty when provided.")
      .optional(),
    targetModelId: z
      .string()
      .trim()
      .min(1, "Target model ID cannot be empty when provided.")
      .optional(),
    routedSharePercent: routedSharePercentSchema.optional(),
  })
  .strict()
  .superRefine((input, ctx) => {
    if (input.targetModelId && input.targetModelId === input.workload.modelId) {
      ctx.addIssue({
        code: "custom",
        path: ["targetModelId"],
        message: "Target model must differ from the current workload model.",
      });
    }
  });
