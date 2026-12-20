# TokenPilot Build Log

## 2026-12-20 — Stage 4, Milestone 6: Combined Optimization Plan

### Implementation
- Added `PrimaryOptimizationSelection`, `WorkloadPlanSelection`, `AppliedOptimizationStep`, `WorkloadCombinedPlanResult`, and `PortfolioCombinedPlanResult` to `lib/optimization/types.ts`.
- Implemented `lib/optimization/evaluate-combined-plan.ts` (`checkStrategyCompatibility`, `reconcileWorkloadPlanSelection`, `evaluateWorkloadCombinedPlan`, `evaluatePortfolioCombinedPlan`, `COMBINED_PLAN_STACKING_DISCLOSURE`):
  - Enforces mutual exclusion across Stage A strategies (`model_cost`, `prompt_caching`, `batch`, `intelligent_routing`) and sequential Stage B (`committed_capacity` at `80/100` of remaining Stage A spend).
  - Applies only strategies whose current status is `available`, reconciles stale selections with visible removal reasons, verifies that incremental step savings equal total savings via `compareExactMoney`, and leaves `lib/monthly-cost.ts`, `lib/pricing/models.ts`, and M1–M5 evaluators untouched.
  - Includes all workloads in portfolio totals (including untouched and conditional-baseline workloads, which are flagged as conditional estimates with `$0` verified savings) and computes exact 12-month annualized savings.
- Added `components/combined-optimization-plan.tsx` and isolated `planSelections` / `planRemovedReasons` state with persistent stale-selection reconciliation (`reconcilePortfolioPlanSelections` in `useEffect`), removal cleanup, and disabled controls with an explicit explanation for conditional-baseline workloads in `app/monthly-cost-calculator.tsx` (workloads mode only; manual custom-rate mode unchanged).

### Tests and verification
- Expanded `tests/optimization.test.mjs` with Milestone 6 tests covering standalone parity, no-selection baseline, exact M4+M2 (`$1.04 -> $0.52 -> $0.416`) and M1/M3/M5+M2 sequential math, every incompatible strategy pair, non-available selection rejection, stale-selection reconciliation (including persistent state removal and no-op preservation for valid state), multi-workload portfolios with conditional baselines, zero-token/zero-baseline cases, the incremental-savings invariant, and M1–M5 regression protection.
- `npm run lint`: passed.
- `npx next typegen`: passed.
- `npm run typecheck`: passed.
- `npm test`: passed, 87/87 tests across 6 test files (0 failures).
- `git diff --check`: passed.
- `npx next build --webpack`: passed.
- `npm run build` (Turbopack): passed.

## 2026-12-20 — Stage 4, Milestone 5: Intelligent Routing Cost Simulation

### Implementation
- Added `IntelligentRouting*` types in `lib/optimization/types.ts` and strict `intelligentRoutingInputSchema` in `lib/optimization/validation.ts` enforcing whole-integer `routedSharePercent` in `0..99` (rejecting `100%` to avoid duplicating Milestone 1 full-model migration) and rejecting `targetModelId === workload.modelId`.
- Implemented `lib/optimization/evaluate-intelligent-routing.ts` (`evaluateIntelligentRoutingOpportunity`, `supportsReliableIntelligentRouting`, `parseOptionalRoutedSharePercent`, `reconcileIntelligentRoutingFormState`, `INTELLIGENT_ROUTING_DISCLAIMER`, `INTELLIGENT_ROUTING_SAME_TOKEN_MIX_ASSUMPTION`):
  - Computes exact `BigInt` split costs via `calculateMonthlyCostExact`, `multiplyExactMoneyByFraction`, `sumExactMoney`, and `subtractExactMoney` without modifying `lib/monthly-cost.ts` or catalog pricing.
  - Gates conditional primary and target models to `unavailable`, missing/unknown inputs to `needs_input`, and `0%`, `ineligible`, zero-token, and non-cheaper mixes to `ineligible`.
  - Clearly labels M5 as a deterministic routing cost simulation (no live traffic routing) and surfaces the same-token-mix assumption.
- Added `components/intelligent-routing-opportunity-list.tsx` and isolated per-workload `routingValues` / `routingErrors` state with edit reconciliation and removal cleanup in `app/monthly-cost-calculator.tsx`, preserving manual custom-rate mode and Milestones 1–4.

### Tests and verification
- Expanded `tests/optimization.test.mjs` with Milestone 5 tests covering exact split math, simulation-only and same-token-mix disclosures, `1–99%` enforcement, `0%` and zero-token ineligibility, `100%` rejection, conditional/unknown model gating, edit reconciliation, and M1–M4 regression protection.
- `npm run lint`: passed.
- `npx next typegen`: passed.
- `npm run typecheck`: passed.
- `npm test`: passed, 81/81 tests across 6 test files (0 failures).
- `git diff --check`: passed.
- `npx next build --webpack`: passed.
- `npm run build` (Turbopack): passed.

## 2026-12-20 — Stage 4, Milestone 4: Batch Processing Optimization

### Implementation
- Added explicit verified `batchProcessing` metadata (`inputPricePerMillion`, `outputPricePerMillion`, completion windows, caching-interaction notes, canonical Google URLs `https://aistudio.google.com/docs/batch-api` / `https://aistudio.google.com/docs/pricing`, Anthropic Message Batches docs, and individual Groq model URLs `https://console.groq.com/docs/model/openai/gpt-oss-120b` & `20b` plus `https://console.groq.com/docs/batch`, all verified `2026-12-20`) to the five unconditional batch-supported catalog models: `anthropic/claude-opus-5-5`, `anthropic/claude-sonnet-5-5`, `google_gemini/gemini-2.5-flash-lite`, `groq/gpt-oss-120b`, and `groq/gpt-oss-20b`.
- Preserved existing standard baseline prices, internal catalog IDs, and all Milestone 1–3 behavior; DeepSeek (`supportsBatch: false`) and conditional-pricing models remain `unavailable`.
- Added `BatchProcessing*` types in `lib/optimization/types.ts` and `batchProcessingInputSchema` in `lib/optimization/validation.ts`.
- Implemented `lib/optimization/evaluate-batch-processing.ts` (`evaluateBatchProcessingOpportunity`, `supportsReliableBatchProcessing`, `reconcileBatchProcessingFormState`, `BATCH_PROCESSING_DISCLAIMER`):
  - Computes exact `BigInt` batch input/output and savings using explicit catalogued batch rates (never a generic 50% multiplier) without combining with prompt caching.
  - Requires explicit two-field confirmation (`eligibility`, `eligibilityBasis`) confirming 100% of the represented workload tolerates asynchronous execution; zero-token (`0` input and `0` output) workloads return `ineligible` with no savings percentage.
- Added `components/batch-processing-opportunity-list.tsx` and isolated per-workload `batchDecisions` / `batchBasisErrors` state with edit reconciliation and removal cleanup in `app/monthly-cost-calculator.tsx`. Surfaced provider account-access limitations (Gemini 2.5 Flash-Lite prior-usage restriction and Groq Developer plan requirement) and caching non-stacking rules.

### Tests and verification
- Expanded `tests/optimization.test.mjs` with Milestone 4 tests covering catalog gating, Anthropic/Gemini/Groq exact savings and canonical links, input-only/output-only/zero-token handling, DeepSeek/conditional `unavailable` behavior, eligibility/basis validation, edit reconciliation, and Milestone 1–3 regression checks.
- `npm run lint`: passed.
- `npx next typegen`: passed.
- `npm run typecheck`: passed.
- `npm test`: passed, 77/77 tests across 6 test files (0 failures).
- `git diff --check`: passed.
- `npx next build --webpack`: passed.
- `npm run build` (Turbopack): exited with code 0.

## 2026-12-20 — Stage 4, Milestone 3: Prompt Caching Optimization

### Implementation
- Added verified Groq prompt-caching policy metadata (`https://console.groq.com/docs/prompt-caching`, verified `2026-12-20`) exclusively to `groq/gpt-oss-120b` and `groq/gpt-oss-20b` in `lib/pricing/models.ts`, documenting no additional cache-write charge and exact prefix-match requirements.
- Added `sumExactMoney` to `lib/monthly-cost.ts` using exact `BigInt` decimal addition without modifying existing baseline signatures.
- Added `promptCachingInputSchema` in `lib/optimization/validation.ts` enforcing non-negative safe integers bounded by `workload.monthlyInputTokens`, with an early integer guard in `superRefine` so non-integer inputs (`1.5`, `NaN`, `Infinity`) return Zod validation failures cleanly instead of throwing inside `BigInt`.
- Implemented `lib/optimization/evaluate-prompt-caching.ts` (`evaluatePromptCachingOpportunity`, `supportsReliablePromptCaching`, `parseOptionalCachedReadInput`, `reconcilePromptCachingFormState`):
  - Only models with `supportsCaching: true`, verified `promptCaching` metadata, non-null `cachedInputPricePerMillion`, and no `pricingApplicability` restriction receive calculable prompt-caching estimates.
  - Missing cached-read usage returns `needs_input`; explicit `0` returns `ineligible`; unsupported and conditional models return `unavailable`.
  - Cached-read tokens are subtracted from total input tokens via `BigInt` so cached and uncached input tokens are counted once, output tokens retain standard pricing, and no future cache-hit rate is predicted.
- Added `components/prompt-caching-opportunity-list.tsx` and integrated per-workload state in `app/monthly-cost-calculator.tsx`, including edit-time reconciliation to clear obsolete state when switching away from supported models, revalidate or clear errors when `monthlyInputTokens` changes, and guard render-time evaluation against uncaught exceptions.

### Tests and verification
- Expanded `tests/optimization.test.mjs` to cover `groq/gpt-oss-20b`, Anthropic Opus/Sonnet returning `unavailable`, 100% cached input, zero total input with zero cached reads, fractional/`NaN`/`Infinity` rejection, edited-workload reconciliation, and Milestone 1/2 regression checks.
- `npm run lint`: passed.
- `npx next typegen`: passed.
- `npm run typecheck`: passed.
- `npm test`: passed, 71/71 tests across 6 test files (0 failures).
- `git diff --check`: passed.
- `npx next build --webpack`: failed inside the offline sandbox when fetching `Geist`/`Geist Mono` from `fonts.googleapis.com`; passed when run with network access (`BypassSandbox`) or cached fonts.
- `npm run build` (Turbopack): exited with code 0 during initial run but emitted an internal Rust thread panic (`tokio-rt-worker` panicked at `turbopack/crates/turbo-tasks-backend/src/backend/mod.rs:3831:13` with a garbage-collected `TaskId`), causing the subsequent sandboxed run to clear Turbopack's filesystem cache and fail offline font fetching; running with network access completed with exit code 0. Not treated as a completely clean build due to the observed Turbopack worker panic and offline font-fetch restriction.

## 2026-12-19 — Stage 4, Milestone 2: Committed Capacity Optimization

### Implementation
- Added a deterministic committed-capacity evaluator with explicit per-workload eligibility and eligibility-basis inputs. `eligible` with a basis calculates an opportunity; `ineligible` returns no savings; `unknown` or missing eligibility/basis returns `needs_input`.
- Applied the assignment-assumed illustrative 20% discount only: exact `BigInt` decimal arithmetic calculates 80% optimized cost and 20% potential savings. This is disclosed as an assignment assumption, not verified provider eligibility or contract pricing.
- Preserved pricing safety: workloads with conditional catalog pricing return `unavailable` without a committed-capacity savings claim.
- Added per-workload eligibility state separate from workload usage, preserving it through edits and removing it with deleted workloads. The provider-workload UI collects the decision and basis, while custom manual-rate mode remains unchanged.
- Added whitespace-only basis validation with an accessible inline error display. Added exact-fraction multiplication support with a terminating-decimal requirement and a bounded denominator-scale check to prevent excessive processing.

### Tests and verification
- Added optimization tests for exact terminating and non-terminating fractions, scale-bound rejection, explicit eligibility states, missing input, whitespace validation, zero usage, independent workload evaluation, conditional pricing, and exact savings reconciliation.
- `npm run lint`: passed.
- `npx next typegen`: passed.
- `npm run typecheck`: passed.
- `npm test`: passed, 6 test files, 0 failures.
- `git diff --check`: passed.
- `npx next build --webpack`: passed.
- `npm run build`: blocked by the environment's Turbopack process/port restriction during CSS compilation; it was not reported as a successful standard build.

## 2026-12-19 — Stage 4, Milestone 1: Model Cost Opportunities

### Implementation
- Added shared optimization result/input types and a strict model-comparison Zod schema that reuses `workloadEntrySchema`.
- Added `calculateMonthlyCostExact`, exact decimal comparison/subtraction, and rational savings percentage helpers using the existing `BigInt` decimal representation. Existing baseline function signatures and return values remain unchanged.
- Added a pure catalog model comparison evaluator. It reports only strictly lower-cost candidates as opportunities, returns unavailable results for unknown candidates and documented conditional pricing scopes, and includes source URLs, verification dates, and the quality/suitability warning.
- Added pricing-applicability metadata for catalog entries whose source notes describe context, effective-date, endpoint-region, or time-of-day conditions. No prices were changed or invented.
- Added a responsive opportunity list and calculator integration for catalog-backed workloads only. Manual custom-rate mode remains baseline-only. Display formatting preserves exact decimal digits.

### Tests and verification
- Added 11 optimization tests covering baseline agreement, exact amounts and ratios, large volumes, cheaper/equal/more-expensive candidates, unknown candidates, conditional pricing, multiple candidates, validation, zero baseline, metadata, and exact display formatting.
- `npm run lint`: passed.
- `npx next typegen`: passed.
- `npm run typecheck`: passed.
- `npm test`: passed, 50/50 tests.
- `npm run build`: passed.
- Node emitted existing `MODULE_TYPELESS_PACKAGE_JSON` warnings for native TypeScript test imports; tests passed.
- Commit: `3e7b947 feat: add model cost optimization opportunities`.

## 2026-12-19 — Groq AI Intake Provider Migration

- Migrated the server-only workload extraction call from OpenAI to Groq's OpenAI-compatible Chat Completions endpoint: `https://api.groq.com/openai/v1/chat/completions`.
- The service now requires `GROQ_API_KEY` and `GROQ_INTAKE_MODEL`; `.env.example` configures the supported strict Structured Outputs model `openai/gpt-oss-20b` without a secret.
- Preserved the existing prompt, strict `response_format.json_schema`, 20-second timeout, sanitized error handling, Zod validation, local route rate limiting, and explicit UI review requirements.
- Verified against Groq documentation that `openai/gpt-oss-20b` supports strict JSON Schema Structured Outputs. Groq plan availability and free-tier limits are account-dependent.

---

## 2026-12-19 — Stage 3 AI Workload Intake UI

- Added an AI Intake panel to provider-workload mode without changing the custom manual-rate mode.
- Users can submit plain-English descriptions to `/api/intake`, view loading and sanitized validation/API/timeout/rate-limit failures, and review returned drafts.
- Each draft is fully editable, preserves missing numeric fields as blanks, can be removed, and requires an explicit confirmation checkbox before existing workload validation adds it to the calculator.
- Added privacy messaging that descriptions go to the TokenPilot server and OpenAI for extraction and should not include secrets or sensitive customer data.
- Added review-flow tests covering missing-value preservation, safe catalog defaults, and final validation through the existing workload parser.

---

## 2026-12-19 — Stage 2 AI Workload Intake API

### Implementation
- Added `POST /api/intake` as a Node.js App Router route using the Stage 1 server-only OpenAI extraction service and existing Zod schemas.
- The route accepts only `{ "description": string }`, rejects unknown client fields (including client-provided API configuration), validates JSON and the existing description limits, and enforces a 20 KB request-body limit.
- Successful responses return validated extraction drafts only. OpenAI model configuration, usage metadata, raw provider responses, API keys, and upstream error detail remain server-side.
- Added sanitized error handling for invalid requests, missing configuration, upstream authentication/rate-limit-or-quota failures, malformed output, timeouts, and unexpected upstream failures.
- Added a fixed-window in-memory limit of five requests per minute per forwarded client IP, with `Retry-After` on local limiter rejection and a 1,000-active-client cap to bound local memory use.

### Limitation
- The rate limiter is per-process only. Serverless and horizontally scaled instances do not share its state, so it is not global protection. Forwarded IP headers also need trusted-proxy configuration. Production deployment requires shared rate-limit storage and trusted-proxy client identity configuration.

### Tests
- Added route tests for successful extraction, strict request validation, body/content-type controls, configuration errors, sanitized upstream errors, malformed AI output, timeout mapping, and local rate limiting.

---

## 2026-12-18 — Monthly Cost Calculation Hardening & Verification

### What was reviewed
- Inspected `lib/monthly-cost.ts`, `app/monthly-cost-calculator.tsx`, and `tests/monthly-cost.test.mjs`.
- Verified the deterministic per-million formula: `(tokens / 1,000,000) * pricePerMillion` summed across input and output usage, with no AI dependencies.

### Findings addressed
1. **Form string parsing (`Number("") === 0` pitfall)**: `app/monthly-cost-calculator.tsx` previously passed `Number(values.*)` directly to `calculateMonthlyCost`, which could coerce empty or whitespace strings to `0` if native HTML5 validation was bypassed, and allowed non-decimal numeric formats like hex literals or `"-0"`.
2. **Binary floating-point drift**: Raw IEEE-754 arithmetic produced precision artifacts on decimal prices and large volumes (for example, `(3_000_000 / 1_000_000) * 0.1 === 0.30000000000000004` and `(123_456_789_012 / 1_000_000) * 0.075 === 9259.259175899999`).
3. **Negative zero (`-0`) handling**: `-0` passed `>= 0` checks and formatted as `-$0.00` in `Intl.NumberFormat`.

### Changes implemented
- **`lib/monthly-cost.ts`**:
  - Added `parseMonthlyCostInput` and `MonthlyCostFormValues` to strictly validate raw string inputs (rejecting empty/whitespace strings, negative values including `"-0"`, non-decimal literals, `NaN`, `Infinity`, fractional token counts, and unsafe integers).
  - Updated `calculateMonthlyCost` to guard against non-object inputs, normalize `-0` to `+0`, and perform exact `BigInt`-scaled decimal arithmetic before converting results back to finite numbers.
- **`app/monthly-cost-calculator.tsx`**:
  - Wired `handleSubmit` to validate form values through `parseMonthlyCostInput` before invoking `calculateMonthlyCost`, preserving the existing UI and layout.
  - Normalized `-0` to `+0` in `formatCurrency`.
- **`tests/monthly-cost.test.mjs`**:
  - Expanded unit test coverage to 12 tests covering zero usage, `-0` normalization, input-only usage, output-only usage, combined usage, decimal pricing, large monthly token volumes (multi-billion and `Number.MAX_SAFE_INTEGER`), negative values, empty/invalid form inputs, overflow to `Infinity`, and determinism.

### Verification
- `npm run test`: 12/12 tests passed.
- `npm run lint`: passed with no errors.
- `npm run typecheck`: passed (`tsc --noEmit`).
- `npm run build`: Next.js production build succeeded (`/` and `/_not-found` prerendered).

---

## 2026-12-19 — CI Workflow & Multi-Provider Workload Input

### CI Configuration (`.github/workflows/ci.yml`)
- Added GitHub Actions workflow running on `push` to `main` and `pull_request` using Node.js 24 with npm dependency caching (`package-lock.json`).
- Runs `npm ci`, `npm run lint`, `npx next typegen`, `npm run typecheck`, `npm test`, and `npm run build` with read-only `contents: read` permissions and no exposed secrets.

### Multi-Provider Workload Input Implementation
1. **Verified Pricing Catalog (`lib/pricing/models.ts`)**:
   - Added verified public per-1M-token USD pricing across six provider categories (`openai`, `anthropic`, `google_gemini`, `mistral`, `deepseek`, `groq`) organized by `flagship`, `mid-tier`, and `small` tiers.
   - Included only models with verified published self-serve rates (2 active V4 models for DeepSeek; 2 self-serve production open-weight models for Groq), with source URLs and `2026-12-19` verification dates recorded in `PRICING_SOURCES.md` and `MODEL_TIERS.md`.
2. **Validation & Deterministic Multi-Workload Engine (`lib/validation/workload.ts`, `lib/calculations/workload-cost.ts`, `lib/monthly-cost.ts`)**:
   - Added Zod schemas (`workloadEntrySchema`, `workloadListSchema`) and strict raw-form parsing (`parseWorkloadEntryForm`) validating provider/model alignment, task types, and non-negative safe integers.
   - Added `sumMonthlyCostBreakdowns` in `lib/monthly-cost.ts` using `BigInt`-scaled decimal addition so multi-workload totals avoid binary floating-point drift.
   - Added `calculateWorkloadCost` and `calculatePortfolioCost` reusing `calculateMonthlyCost`, keeping `monthlyRequests` strictly as metadata (never multiplying already-monthly token totals).
   - Enabled `allowImportingTsExtensions` in `tsconfig.json` so `.ts` relative imports resolve identically under `tsc --noEmit`, Next.js Turbopack, and Node.js 24 native test execution.
3. **UI Components (`components/workload-entry-form.tsx`, `components/workload-list.tsx`, `app/monthly-cost-calculator.tsx`, `app/globals.css`)**:
   - Built provider-filtered model selector with tier grouping and verified rate card preview, task type selector, monthly token/request inputs, and add/edit/remove workload list.
   - Added portfolio monthly spend summary alongside the preserved `Custom manual rates` calculator mode.
4. **Tests & Documentation (`tests/workload-cost.test.mjs`, `ARCHITECTURE.md`, `MODEL_TIERS.md`, `PRICING_SOURCES.md`)**:
   - Added automated tests for catalog metadata integrity, Zod validation, provider-model mismatch rejection, request-volume non-double-counting, multi-provider aggregation, edit/remove recalculation, and decimal summation precision.

### Verification
- `npm run lint`: passed (`eslint`).
- `npx next typegen` + `npm run typecheck`: passed (`tsc --noEmit`).
- `npm run test`: 20/20 tests passed (`0` failed across `tests/monthly-cost.test.mjs` and `tests/workload-cost.test.mjs`).
- `npm run build`: Next.js production build succeeded (`/` and `/_not-found` prerendered).

### Tailwind CSS Migration
- Migrated component styling from `app/globals.css` (reduced from 1,235 lines to 116 lines) directly into Tailwind v4 utility classes across:
  1. `components/workload-list.tsx`
  2. `components/workload-entry-form.tsx`
  3. `app/monthly-cost-calculator.tsx`
- Moved project palette tokens (`--color-paper`, `--color-sidebar`, `--color-surface`, `--color-ink`, `--color-muted`, `--color-line`, `--color-green`, `--color-green-soft`, `--color-orange`, `--color-yellow`) into `@theme` and wrapped global resets and `:focus-visible` accessibility rules in `@layer base`.
- Kept only global ruled-paper `body` styling, `@keyframes rise-in` / `.animate-rise-in`, `.result-panel-hatch::after` (`clip-path` diagonal accent), and `@media (prefers-reduced-motion: reduce)` in `app/globals.css`.
- Re-verified `npm run lint`, `npx next typegen`, `npm run typecheck`, `npm test` (20/20 passed), and `npm run build` with zero changes to calculation or pricing logic.
