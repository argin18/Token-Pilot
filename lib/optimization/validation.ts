import { z } from "zod";

import { workloadEntrySchema } from "../validation/workload.ts";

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