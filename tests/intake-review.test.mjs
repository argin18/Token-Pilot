import assert from "node:assert/strict";
import test from "node:test";

import { createDraftFormValues } from "../lib/validation/intake.ts";
import { parseWorkloadEntryForm } from "../lib/validation/workload.ts";

test("intake review preserves missing numeric values as blank fields", () => {
  const values = createDraftFormValues({
    draftId: "draft-1",
    provider: "openai",
    modelId: "openai/gpt-6.2-sol",
    mentionedModel: "GPT-6.2 Sol",
    taskType: "chat_support",
    monthlyInputTokens: null,
    monthlyOutputTokens: null,
    monthlyRequests: null,
    issues: ["Monthly input tokens were not specified."],
    assumptions: [],
  });

  assert.equal(values.monthlyInputTokens, "");
  assert.equal(values.monthlyOutputTokens, "");
  assert.equal(values.monthlyRequests, "");
  assert.throws(() => parseWorkloadEntryForm(values, "workload-1"), RangeError);
});

test("intake review retains a matching catalog model and safely falls back for unmatched drafts", () => {
  const matching = createDraftFormValues({
    draftId: "draft-1",
    provider: "anthropic",
    modelId: "anthropic/claude-sonnet-5-5",
    mentionedModel: "Claude Sonnet 5.5",
    taskType: "summarization",
    monthlyInputTokens: 2_000_000,
    monthlyOutputTokens: 500_000,
    monthlyRequests: 20_000,
    issues: [],
    assumptions: [],
  });
  assert.equal(matching.modelId, "anthropic/claude-sonnet-5-5");

  const unmatched = createDraftFormValues({
    draftId: "draft-2",
    provider: null,
    modelId: null,
    mentionedModel: "Unknown model",
    taskType: null,
    monthlyInputTokens: 0,
    monthlyOutputTokens: 0,
    monthlyRequests: 0,
    issues: [],
    assumptions: [],
  });
  assert.equal(unmatched.provider, "openai");
  assert.equal(unmatched.modelId, "openai/gpt-6.3-astra");
});

test("confirmed intake-review values use the existing workload parser", () => {
  const entry = parseWorkloadEntryForm(
    {
      provider: "mistral",
      modelId: "mistral/mistral-small-4",
      taskType: "classification_extraction",
      monthlyInputTokens: "3000000",
      monthlyOutputTokens: "500000",
      monthlyRequests: "12000",
    },
    "workload-2",
  );

  assert.equal(entry.id, "workload-2");
  assert.equal(entry.monthlyInputTokens, 3_000_000);
});
