# TokenPilot – Project Progress

## Project Overview

TokenPilot is an LLM cost optimization platform that helps developers and businesses understand their AI API spending and identify potential savings.

## Development Status

| Stage | Description | Status |
|---|---|---|
| 1 | AI Workload Extraction and Validation | Completed |
| 2 | Server-side Intake API | Completed |
| 3 | AI Workload Intake UI | Completed |
| 4 | Deterministic Optimization Engine | Completed (Milestones 1–6 complete; 6 of 6 milestones complete) |
| 5 | Results Dashboard, Lead Capture and Sharing | Pending |
| 6 | Testing, Documentation and Deployment | Pending |

## Completed Work

### Stage 1 – AI Extraction Foundation
- Structured AI workload extraction.
- Zod validation and output constraints.
- Numeric anti-inference safeguards.
- Server-only API configuration.

### Stage 2 – Backend API
- POST /api/intake.
- Request validation and body-size limits.
- Rate limiting and sanitized errors.
- Automated API tests.

### Stage 3 – AI Workload Intake UI
- Plain-English workload description.
- AI extraction and editable drafts.
- Missing-value preservation.
- Manual review and confirmation.
- Integration with the existing calculator.

### AI Provider
- Migrated extraction from OpenAI to Groq.
- Configurable server-side API key and model.
- Manual workload entry remains available.

## Current Engineering Rules

- AI extracts information; TypeScript calculates costs.
- Never invent or silently estimate pricing.
- Never silently infer missing token or request counts.
- Validate all workload inputs.
- Require user confirmation before accepting AI drafts.
- Keep API secrets server-side.
- Test every important calculation and business rule.

## Remaining Work

- [x] Stage 4: Optimization engine (Milestones 1–6 complete; 6 of 6 milestones complete).
  - [x] Prompt Caching.
  - [x] Batch Processing.
  - [x] Intelligent Routing (simulation only).
  - [x] Selected Plans and Portfolio Integration.
  - [x] Final Verification and Documentation.
- [ ] Stage 5: Results dashboard.
- [ ] Stage 5: Lead capture and backend persistence.
- [ ] Stage 5: Shareable reports and Open Graph previews.
- [ ] Stage 6: Automated testing and CI.
- [ ] Stage 6: Deployment.
- [ ] Stage 6: Documentation and demo video.
- [ ] Stage 6: Final submission.

## Development History

Update this section after completing each milestone with its date, implementation summary, verification results, and Git commit hash.

### 2026-12-19 — Stage 4, Milestone 1: Model Cost Opportunities
- Added exact-money helpers and model-comparison input validation without changing baseline cost APIs.
- Added deterministic, catalog-backed cheaper-model opportunities with pricing references and an explicit quality/suitability warning.
- Integrated the opportunity list into provider-workload mode; custom manual-rate mode remains baseline-only.
- Verification: lint, Next type generation, typecheck, 50/50 tests, and production build passed.
- Commit: `3e7b947 feat: add model cost optimization opportunities`.

### 2026-12-20 — Stage 4, Milestone 6: Combined Optimization Plan
- Added `lib/optimization/evaluate-combined-plan.ts` and `components/combined-optimization-plan.tsx` to combine at most one available Stage A strategy (`model_cost`, `prompt_caching`, `batch`, or `intelligent_routing`) with optional Stage B (`committed_capacity` at `80/100` of remaining Stage A cost) using exact `BigInt` arithmetic and `compareExactMoney` invariant verification.
- Added compatibility enforcement, stale-selection reconciliation with visible removal reasons, conditional-baseline flagging (`$0` verified savings), full-portfolio monthly and 12-month annualized totals, and prominent unverified M2 stacking disclosures without modifying `lib/monthly-cost.ts`, `lib/pricing/models.ts`, manual mode, or M1–M5 evaluators.
- Verification: lint, Next typegen, typecheck, 87/87 tests across 6 files, `git diff --check`, webpack build, and Turbopack build passed.
- Commit: not created; awaiting final review before committing.

### 2026-12-20 — Stage 4, Milestone 5: Intelligent Routing Cost Simulation
- Added `IntelligentRouting*` types, `intelligentRoutingInputSchema` (`0–99%` integer split, rejecting `100%` as covered by M1 and rejecting same-model routing), and `evaluateIntelligentRoutingOpportunity` using exact `BigInt` split arithmetic without modifying `lib/monthly-cost.ts` or catalog pricing.
- Explicitly disclosed simulation-only scope (no live traffic routing) and prominently surfaced the same-token-mix assumption, while gating conditional primary/target models to `unavailable` and `0%`/zero-token workloads to `ineligible`.
- Added `components/intelligent-routing-opportunity-list.tsx` and isolated per-workload `routingValues`/`routingErrors` state with edit reconciliation in `app/monthly-cost-calculator.tsx`, keeping manual mode and M1–M4 unchanged.
- Verification: lint, Next typegen, typecheck, 81/81 tests across 6 files, `git diff --check`, webpack build, and Turbopack build passed.
- Commit: not created; awaiting final review before committing.

### 2026-12-20 — Stage 4, Milestone 4: Batch Processing Optimization
- Added explicit verified `batchProcessing` pricing and constraints (verified `2026-12-20`) to the five unconditional batch-supported models (`anthropic/claude-opus-5-5`, `anthropic/claude-sonnet-5-5`, `google_gemini/gemini-2.5-flash-lite`, `groq/gpt-oss-120b`, `groq/gpt-oss-20b`), using canonical Google docs URLs and individual Groq model URLs while documenting actual Groq API model IDs (`openai/gpt-oss-120b`, `openai/gpt-oss-20b`).
- Added `BatchProcessing*` types, `batchProcessingInputSchema`, `evaluateBatchProcessingOpportunity`, `supportsReliableBatchProcessing`, and `reconcileBatchProcessingFormState` using exact `BigInt` decimal arithmetic (no generic 50% multiplier, independent of prompt caching, `ineligible` for zero-token usage, `unavailable` for DeepSeek and conditional models).
- Added `components/batch-processing-opportunity-list.tsx` and isolated per-workload batch eligibility state in `app/monthly-cost-calculator.tsx`, disclosing the 100%-workload async suitability assumption, Gemini 2.5 Flash-Lite prior-usage restriction, and Groq Developer plan requirement while keeping manual mode and Milestones 1–3 unchanged.
- Verification: lint, Next typegen, typecheck, 77/77 tests across 6 files, `git diff --check`, webpack build, and standard Turbopack build passed.
- Commit: not created; awaiting final review before committing.

### 2026-12-20 — Stage 4, Milestone 3: Prompt Caching Optimization
- Added verified Groq prompt-caching policy metadata (`https://console.groq.com/docs/prompt-caching`, verified `2026-12-20`) exclusively to `groq/gpt-oss-120b` and `groq/gpt-oss-20b`, gating reliable caching estimates strictly to explicitly supported models without predicting cache hits.
- Added `sumExactMoney`, `promptCachingInputSchema`, `evaluatePromptCachingOpportunity`, `supportsReliablePromptCaching`, and `reconcilePromptCachingFormState` using exact `BigInt` decimal arithmetic for uncached input, cached-read input, zero cache-write, and standard output costs.
- Added `components/prompt-caching-opportunity-list.tsx` and independent per-workload state in `app/monthly-cost-calculator.tsx`, displaying observed-usage disclaimers, assumptions, and limitations while keeping manual custom-rate mode unchanged.
- Fixed edited-workload render crash and non-integer Zod `superRefine` `BigInt` error during independent code review, and expanded `tests/optimization.test.mjs`.
- Verification: lint, Next typegen, typecheck, 71/71 tests across 6 files, `git diff --check`, and webpack production build (with font cache/network access) passed; standard Turbopack `npm run build` exited with code 0 but earlier emitted an internal `tokio-rt-worker` panic (not a completely clean build) and failed offline font fetch when cache was cleared.
- Commit: not created; awaiting final review before committing.
- Added deterministic committed-capacity opportunities that require an explicit eligibility decision and non-empty basis; unknown or missing input returns `needs_input`, and ineligible workloads report no savings.
- Applied the assignment-assumed illustrative 20% discount with exact `BigInt` decimal arithmetic for 80% optimized cost and 20% potential savings. Conditional baseline pricing returns unavailable without a savings claim.
- Added per-workload eligibility state, accessible whitespace-only basis validation, exact-fraction scale safety bounds, focused tests, and final code review.
- Verification: lint, Next type generation, typecheck, 6 test files with 0 failures, diff check, and webpack production build passed. Standard Turbopack build remains blocked by the environment's process/port restriction during CSS compilation.
- Commit: not created; implementation, testing, and final review are complete and ready to commit.
