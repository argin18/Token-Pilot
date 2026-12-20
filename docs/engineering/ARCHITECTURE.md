# TokenPilot Architecture

## Overview

TokenPilot separates pricing data, input validation, deterministic cost calculation, and React UI components so financial calculations remain auditable, AI-independent, and testable under Node.js 24 without a browser or external services.

---

## Module Boundaries

```text
app/
  page.tsx                        # Server Component entry point
  monthly-cost-calculator.tsx     # Client workspace orchestrating multi-provider & manual modes
  api/intake/route.ts             # Server-only plain-English workload extraction endpoint
  globals.css                     # Design system tokens and responsive layout styles

components/
  ai-workload-intake.tsx          # Client intake, editable review, and explicit confirmation flow
  workload-entry-form.tsx         # Provider/model/task/volume form with verified rate preview
  workload-list.tsx               # Added workloads list with edit/remove controls
  optimization-opportunity-list.tsx # Source-backed model cost opportunities
  committed-capacity-opportunity-list.tsx # Explicit-eligibility illustrative 20% committed-capacity cards
  prompt-caching-opportunity-list.tsx # Observed cached-read prompt-caching opportunity cards
  batch-processing-opportunity-list.tsx # Explicit-eligibility asynchronous batch-processing cards
  intelligent-routing-opportunity-list.tsx # Rule-based routing cost simulation cards
  combined-optimization-plan.tsx  # Sequential Stage A -> Stage B combined portfolio optimization plan

lib/
  pricing/models.ts               # Verified provider & model rate catalog (pure data + lookups)
  validation/workload.ts          # Zod schemas and strict string form parsing for workloads
  monthly-cost.ts                 # Core BigInt-scaled deterministic cost calculation & breakdown summation
  calculations/workload-cost.ts   # Per-workload and portfolio spend aggregation reusing monthly-cost.ts
  optimization/types.ts           # Shared exact-money and optimization result types
  optimization/validation.ts      # Optimization input schemas reusing workloadEntrySchema
  optimization/evaluate-model-cost.ts # Pure catalog-backed model cost comparison
  optimization/evaluate-committed-capacity.ts # Pure explicit-eligibility 20% discount evaluator
  optimization/evaluate-prompt-caching.ts # Pure observed cached-read prompt-caching evaluator
  optimization/evaluate-batch-processing.ts # Pure explicit-eligibility batch-processing evaluator
  optimization/evaluate-intelligent-routing.ts # Pure rule-based routing cost simulation evaluator
  optimization/evaluate-combined-plan.ts # Pure sequential combined optimization plan evaluator
  optimization/format-money.ts    # Exact-money-to-display-string formatting
  ai/extract-workloads.ts         # Server-only Groq structured-output extraction service
  validation/intake.ts            # Intake request/output validation and catalog checks

tests/
  monthly-cost.test.mjs           # Core calculation engine and manual parser unit tests
  workload-cost.test.mjs          # Pricing catalog, Zod validation, multi-workload & precision tests
  optimization.test.mjs           # Model-cost, committed-capacity, and prompt-caching optimization tests
  intake.test.mjs                 # Intake service and schema tests
  intake-review.test.mjs          # Intake draft review and validation flow tests
  intake-route.test.mjs           # Intake route validation, error, and limiter tests
```

---

## Data Flow: Multi-Provider Workload Input

1. **Catalog selection (`lib/pricing/models.ts`)**: User selects one of the six provider categories and an available model with verified public USD per-1M-token rates.
2. **Form & Zod validation (`lib/validation/workload.ts`)**: `parseWorkloadEntryForm` parses raw form strings into safe non-negative integers and validates them with `workloadEntrySchema` (including verifying that `modelId` exists and belongs to `provider`).
3. **Deterministic calculation (`lib/calculations/workload-cost.ts` -> `lib/monthly-cost.ts`)**:
   - `calculateWorkloadCost` passes the entry's `monthlyInputTokens`, `monthlyOutputTokens`, and catalog `inputPricePerMillion` / `outputPricePerMillion` to `calculateMonthlyCost`.
   - `monthlyRequests` is preserved as metadata to compute optional per-request averages (`avgInputTokensPerRequest`, `avgOutputTokensPerRequest`) and portfolio request totals; it **never** multiplies already-monthly token totals.
   - `calculatePortfolioCost` aggregates per-entry breakdowns using `sumMonthlyCostBreakdowns` (`BigInt`-scaled exact decimal addition) to avoid binary floating-point drift across multiple entries.
4. **Manual custom-rate mode**: Preserved inside `app/monthly-cost-calculator.tsx` using `parseMonthlyCostInput` and `calculateMonthlyCost` from `lib/monthly-cost.ts`.

5. **Stage 4, Milestone 1 model cost opportunities**:
  - `lib/optimization/validation.ts` validates comparison inputs using the existing `workloadEntrySchema`; candidate IDs are validated as identifiers but unknown catalog models remain explicit unavailable results.
  - `lib/optimization/evaluate-model-cost.ts` computes exact baseline and candidate costs from catalog standard input/output prices. Only strictly lower-cost candidates are returned as available opportunities. Conditional pricing scopes return unavailable rather than a claimed saving.
  - `lib/monthly-cost.ts` exposes additive exact-money helpers backed by its existing `BigInt` decimal representation. Existing baseline function signatures and return values are unchanged.
  - Exact amounts remain coefficient/scale values through optimization calculations and are converted to display strings only by `lib/optimization/format-money.ts`.
  - `components/optimization-opportunity-list.tsx` displays cost comparisons, source metadata, and the quality/suitability warning in provider-workload mode. Manual custom-rate mode remains baseline-only.

6. **Stage 4, Milestone 3 prompt caching opportunities**:
  - `lib/pricing/models.ts` attaches verified `promptCaching` policy metadata (`https://console.groq.com/docs/prompt-caching`, verified `2026-12-20`) only to `groq/gpt-oss-120b` and `groq/gpt-oss-20b`.
  - `lib/optimization/validation.ts` adds `promptCachingInputSchema` requiring safe non-negative integer cached-read counts that do not exceed `workload.monthlyInputTokens`.
  - `lib/optimization/evaluate-prompt-caching.ts` exports `evaluatePromptCachingOpportunity`, `supportsReliablePromptCaching`, `parseOptionalCachedReadInput`, and `reconcilePromptCachingFormState`. Missing cached-read usage returns `needs_input`; explicit `0` returns `ineligible`; unsupported or conditional models return `unavailable`; positive observed cached reads compute exact `BigInt` uncached-input, cached-read, zero cache-write, and output costs without predicting future cache hits.
  - `lib/monthly-cost.ts` adds `sumExactMoney` to sum component `ExactMoney` amounts without floating-point drift.
  - `components/prompt-caching-opportunity-list.tsx` and `app/monthly-cost-calculator.tsx` keep per-workload cached-read state isolated, reconcile edits against updated workload bounds/model support, and display the observed-usage disclaimer, assumptions, and limitations. Manual custom-rate mode remains unchanged.

7. **Stage 4, Milestone 4 batch processing opportunities**:
  - `lib/pricing/models.ts` attaches explicit verified `batchProcessing` input/output USD per-1M-token rates, completion windows, caching-interaction notes, and canonical/individual source URLs (verified `2026-12-20`) to the five unconditional batch-supported models (`anthropic/claude-opus-5-5`, `anthropic/claude-sonnet-5-5`, `google_gemini/gemini-2.5-flash-lite`, `groq/gpt-oss-120b`, `groq/gpt-oss-20b`).
  - `lib/optimization/validation.ts` adds `batchProcessingInputSchema` requiring explicit `eligibility` and non-empty trimmed `eligibilityBasis` when provided.
  - `lib/optimization/evaluate-batch-processing.ts` exports `evaluateBatchProcessingOpportunity`, `supportsReliableBatchProcessing`, and `reconcileBatchProcessingFormState`. It assumes 100% of the workload's monthly tokens can run asynchronously when marked `eligible`, keeps batch calculations independent from prompt caching and other strategies, returns `unavailable` for DeepSeek (`supportsBatch: false`) and conditional models, returns `needs_input` for missing/`unknown` eligibility or basis, and returns `ineligible` for explicitly ineligible or zero-token workloads.
  - `components/batch-processing-opportunity-list.tsx` and `app/monthly-cost-calculator.tsx` keep per-workload batch eligibility state isolated, distinguish asynchronous workload suitability from account-access requirements (Groq Developer plan, Gemini 2.5 Flash-Lite prior-usage restriction), and leave manual custom-rate mode unchanged.

8. **Stage 4, Milestone 5 intelligent routing cost simulation**:
  - `lib/optimization/validation.ts` adds `intelligentRoutingInputSchema` requiring explicit `eligibility`, non-empty trimmed `eligibilityBasis`, a distinct `targetModelId`, and an integer `routedSharePercent` in `0..99` (`100%` is rejected because full model migration is covered by Milestone 1).
  - `lib/optimization/evaluate-intelligent-routing.ts` exports `evaluateIntelligentRoutingOpportunity`, `supportsReliableIntelligentRouting`, `parseOptionalRoutedSharePercent`, and `reconcileIntelligentRoutingFormState`. It simulates split costs deterministically using exact `BigInt` helpers (`multiplyExactMoneyByFraction`, `sumExactMoney`, `subtractExactMoney`), gates conditional primary/target models to `unavailable`, marks `0%`, `ineligible`, zero-token, and non-cheaper splits as `ineligible`, and discloses both simulation-only status (no live routing) and the same-token-mix assumption.
  - `components/intelligent-routing-opportunity-list.tsx` and `app/monthly-cost-calculator.tsx` keep per-workload routing state isolated, reconcile edits against updated workload models, display the same-token-mix limitation prominently on available cards, and leave manual custom-rate mode and M1–M4 behavior unchanged.

9. **Stage 4, Milestone 6 combined optimization plan**:
  - `lib/optimization/evaluate-combined-plan.ts` exports `checkStrategyCompatibility`, `reconcileWorkloadPlanSelection`, `evaluateWorkloadCombinedPlan`, and `evaluatePortfolioCombinedPlan`.
  - Each workload applies at most one available Stage A strategy (`model_cost`, `prompt_caching`, `batch`, or `intelligent_routing`) followed optionally by Stage B (`committed_capacity` at `80/100` of remaining Stage A spend), verifying via `compareExactMoney` that incremental step savings reconcile to total savings.
  - Portfolio totals include every workload (including untouched and conditional-baseline workloads, which claim `$0` verified savings and are flagged as conditional estimates) and compute exact monthly and 12-month annualized savings.
  - `components/combined-optimization-plan.tsx` and `app/monthly-cost-calculator.tsx` keep per-workload selections isolated, surface stale-selection removal reasons, display sequential before/after step breakdowns and unverified M2 stacking disclosures, and leave manual custom-rate mode and M1–M5 behavior unchanged.

---

## AI Workload Intake API

`POST /api/intake` accepts only a JSON object with a `description` field. It validates the existing 10–4,000-character description limit, rejects unknown request fields, enforces a 20 KB body limit, and calls the server-only Groq extraction service. Successful responses return `{ "extraction": IntakeExtractionResult }`; they never return API configuration, Groq usage metadata, raw model output, or upstream error details.

The route uses a 20-second upstream abort timeout from `lib/ai/extract-workloads.ts`, returns sanitized errors, and sets `Cache-Control: no-store` for every response. It applies a conservative fixed-window limit of five requests per minute using the forwarded client IP when available.

### Rate-limit limitation

The limiter is intentionally in-memory and **per process**. Its bucket map is capped at 1,000 active clients to bound local memory use. In serverless or horizontally scaled deployments, instances do not share state, so this is not global protection and must not be presented as such. Client IP headers also require trusted-proxy configuration in production. Before production exposure, replace or supplement it with a shared edge/store-backed rate limiter and trusted-proxy client identity handling.

## AI Intake Review Flow

In provider-workload mode, the client submits a plain-English description to `POST /api/intake` and renders only the API's validated extraction drafts. Users can edit every provider, verified model, task type, input/output token total, and request total. Missing values remain blank; the client never estimates them. Each draft must be explicitly confirmed and pass the existing `parseWorkloadEntryForm` validation before it becomes a calculator workload. Descriptions are sent to the TokenPilot server and Groq for extraction, so the UI warns users not to enter secrets or sensitive customer data.

---

## Verification & CI

GitHub Actions (`.github/workflows/ci.yml`) runs on pushes to `main` and pull requests using Node.js 24:
1. `npm ci`
2. `npm run lint` (`eslint`)
3. `npx next typegen`
4. `npm run typecheck` (`tsc --noEmit`)
5. `npm test` (`node --conditions=react-server --test tests/*.test.mjs`)
6. `npm run build` (`next build`)
