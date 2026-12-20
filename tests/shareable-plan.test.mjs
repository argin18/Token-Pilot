import assert from "node:assert/strict";
import test from "node:test";

import {
  buildShareablePlanMetadata,
  buildShareablePlanUrl,
  decodeShareablePlan,
  DEFAULT_ESTIMATOR_METADATA,
  encodeShareablePlan,
  getNextWorkloadIdNumber,
  MAX_SHAREABLE_PLAN_ENCODED_LENGTH,
  recalculateShareablePlan,
  SHAREABLE_PLAN_OG_IMAGE_URL,
} from "../lib/optimization/shareable-plan.ts";

function sampleState() {
  return {
    entries: [
      {
        id: "workload-1",
        provider: "groq",
        modelId: "groq/gpt-oss-120b",
        taskType: "chat_support",
        monthlyInputTokens: 1_000_000,
        monthlyOutputTokens: 1_000_000,
        monthlyRequests: 10_000,
      },
      {
        id: "workload-4",
        provider: "anthropic",
        modelId: "anthropic/claude-opus-5-5",
        taskType: "reasoning_analysis",
        monthlyInputTokens: 1_000_000,
        monthlyOutputTokens: 500_000,
        monthlyRequests: 2_000,
      },
    ],
    committedCapacityDecisions: {
      "workload-1": {
        eligibility: "eligible",
        eligibilityBasis: "Covered by planned commitment.",
      },
    },
    promptCachingValues: {
      "workload-1": {
        monthlyCachedReadInputTokens: "400000",
      },
    },
    batchDecisions: {
      "workload-1": {
        eligibility: "eligible",
        eligibilityBasis: "Nightly async batch.",
      },
    },
    routingValues: {
      "workload-4": {
        eligibility: "eligible",
        eligibilityBasis: "Route 40% of FAQ requests to Sonnet 5.5.",
        targetModelId: "anthropic/claude-sonnet-5-5",
        routedSharePercent: "40",
      },
    },
    planSelections: {
      "workload-1": {
        workloadId: "workload-1",
        primary: { strategy: "batch" },
        includeCommittedCapacity: true,
      },
      "workload-4": {
        workloadId: "workload-4",
        primary: { strategy: "intelligent_routing" },
        includeCommittedCapacity: false,
      },
    },
  };
}

test("encodes and decodes shareable optimization plans while preserving workload IDs and independent selections", () => {
  const state = sampleState();
  const built = buildShareablePlanUrl("https://tokenpilot.example", state);
  assert.equal(built.ok, true);

  const parsedUrl = new URL(built.url);
  assert.equal(parsedUrl.pathname, "/");
  const encoded = parsedUrl.searchParams.get("plan");
  assert.ok(encoded && encoded.length > 0);

  const decoded = decodeShareablePlan(encoded);
  assert.equal(decoded.ok, true);
  assert.deepEqual(decoded.plan.entries, state.entries);
  assert.deepEqual(
    decoded.plan.committedCapacityDecisions,
    state.committedCapacityDecisions,
  );
  assert.deepEqual(decoded.plan.promptCachingValues, state.promptCachingValues);
  assert.deepEqual(decoded.plan.batchDecisions, state.batchDecisions);
  assert.deepEqual(decoded.plan.routingValues, state.routingValues);
  assert.deepEqual(decoded.plan.planSelections, state.planSelections);
  assert.equal(getNextWorkloadIdNumber(decoded.plan.entries), 5);
});

test("recalculates restored shared plans deterministically without trusting serialized costs", () => {
  const state = sampleState();
  const encoded = encodeShareablePlan(state);
  assert.equal(encoded.ok, true);

  const decoded = decodeShareablePlan(encoded.encoded);
  assert.equal(decoded.ok, true);

  const recalculated = recalculateShareablePlan(decoded.plan);
  // workload-1: $1.04 -> batch $0.52 -> committed $0.416 (saves $0.624)
  // workload-4: $14.00 -> routing 40% to Sonnet 5.5 -> $11.20 (saves $2.80)
  // Total baseline: $15.04, projected: $11.616, savings: $3.424
  assert.deepEqual(recalculated.totalBaselineMonthlyCost, {
    coefficient: "1504",
    scale: 2,
    currency: "USD",
  });
  assert.deepEqual(recalculated.totalProjectedMonthlyCost, {
    coefficient: "11616",
    scale: 3,
    currency: "USD",
  });
  assert.deepEqual(recalculated.totalMonthlySavings, {
    coefficient: "3424",
    scale: 3,
    currency: "USD",
  });
  assert.deepEqual(recalculated.totalAnnualSavings, {
    coefficient: "41088",
    scale: 3,
    currency: "USD",
  });
});

test("rejects invalid provider/model combinations, unknown keys, and forged cost fields", () => {
  const badModelPayload = Buffer.from(
    JSON.stringify({
      v: 1,
      entries: [
        {
          id: "workload-1",
          provider: "openai",
          modelId: "groq/gpt-oss-120b",
          taskType: "chat_support",
          monthlyInputTokens: 1000,
          monthlyOutputTokens: 500,
          monthlyRequests: 10,
        },
      ],
    }),
    "utf8",
  ).toString("base64url");

  const badModelResult = decodeShareablePlan(badModelPayload);
  assert.equal(badModelResult.ok, false);

  const forgedCostPayload = Buffer.from(
    JSON.stringify({
      v: 1,
      entries: [sampleState().entries[0]],
      totalMonthlySavings: 999999,
    }),
    "utf8",
  ).toString("base64url");
  assert.equal(decodeShareablePlan(forgedCostPayload).ok, false);

  const orphanSelectionPayload = Buffer.from(
    JSON.stringify({
      v: 1,
      entries: [sampleState().entries[0]],
      planSelections: {
        "workload-missing": {
          workloadId: "workload-missing",
          primary: { strategy: "batch" },
          includeCommittedCapacity: false,
        },
      },
    }),
    "utf8",
  ).toString("base64url");
  assert.equal(decodeShareablePlan(orphanSelectionPayload).ok, false);
});

test("rejects malformed payloads, unsupported versions, and oversized payloads", () => {
  assert.equal(decodeShareablePlan("").ok, false);
  assert.equal(decodeShareablePlan("not!valid!base64url").ok, false);
  assert.equal(
    decodeShareablePlan(Buffer.from("{not-json", "utf8").toString("base64url"))
      .ok,
    false,
  );

  const unsupportedVersion = Buffer.from(
    JSON.stringify({ v: 99, entries: [sampleState().entries[0]] }),
    "utf8",
  ).toString("base64url");
  const versionResult = decodeShareablePlan(unsupportedVersion);
  assert.equal(versionResult.ok, false);
  assert.match(versionResult.error, /version/i);

  const oversizedEncoded = "a".repeat(MAX_SHAREABLE_PLAN_ENCODED_LENGTH + 1);
  assert.equal(decodeShareablePlan(oversizedEncoded).ok, false);

  const hugeState = {
    ...sampleState(),
    batchDecisions: {
      "workload-1": {
        eligibility: "eligible",
        eligibilityBasis: "x".repeat(MAX_SHAREABLE_PLAN_ENCODED_LENGTH),
      },
    },
  };
  assert.equal(encodeShareablePlan(hugeState).ok, false);
});

test("generates server-side Open Graph metadata for valid, empty, and invalid shared plans", () => {
  assert.deepEqual(buildShareablePlanMetadata(undefined), DEFAULT_ESTIMATOR_METADATA);

  const encoded = encodeShareablePlan(sampleState());
  assert.equal(encoded.ok, true);

  const validMeta = buildShareablePlanMetadata(encoded.encoded);
  assert.match(String(validMeta.title), /Shared Optimization Plan \(2 workloads\)/);
  assert.match(String(validMeta.description), /\$15\.04\/mo/);
  assert.match(String(validMeta.description), /\$11\.616\/mo/);
  assert.match(String(validMeta.description), /\$3\.424\/mo/);
  assert.match(String(validMeta.description), /illustrative estimates only, not guaranteed/i);
  assert.equal(validMeta.openGraph?.title, validMeta.title);
  assert.equal(validMeta.openGraph?.description, validMeta.description);
  assert.deepEqual(validMeta.openGraph?.images, [
    {
      url: SHAREABLE_PLAN_OG_IMAGE_URL,
      width: 1200,
      height: 630,
      alt: "TokenPilot — Deterministic LLM Spend & Optimization",
    },
  ]);
  assert.deepEqual(validMeta.twitter?.images, [SHAREABLE_PLAN_OG_IMAGE_URL]);

  const invalidMeta = buildShareablePlanMetadata("invalid-payload");
  assert.match(String(invalidMeta.title), /Invalid Shared Plan/);
  assert.equal(invalidMeta.openGraph?.title, invalidMeta.title);
  assert.deepEqual(invalidMeta.twitter?.images, [SHAREABLE_PLAN_OG_IMAGE_URL]);
});
