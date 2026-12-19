# TokenPilot Architecture

## Overview

TokenPilot separates pricing data, input validation, deterministic cost calculation, and React UI components so financial calculations remain auditable, AI-independent, and testable under Node.js 24 without a browser or external services.

---

## Module Boundaries

```text
app/
  page.tsx                        # Server Component entry point
  monthly-cost-calculator.tsx     # Client workspace orchestrating multi-provider & manual modes
  globals.css                     # Design system tokens and responsive layout styles

components/
  workload-entry-form.tsx         # Provider/model/task/volume form with verified rate preview
  workload-list.tsx               # Added workloads list with edit/remove controls

lib/
  pricing/models.ts               # Verified provider & model rate catalog (pure data + lookups)
  validation/workload.ts          # Zod schemas and strict string form parsing for workloads
  monthly-cost.ts                 # Core BigInt-scaled deterministic cost calculation & breakdown summation
  calculations/workload-cost.ts   # Per-workload and portfolio spend aggregation reusing monthly-cost.ts

tests/
  monthly-cost.test.mjs           # Core calculation engine and manual parser unit tests
  workload-cost.test.mjs          # Pricing catalog, Zod validation, multi-workload & precision tests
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

---

## Verification & CI

GitHub Actions (`.github/workflows/ci.yml`) runs on pushes to `main` and pull requests using Node.js 24:
1. `npm ci`
2. `npm run lint` (`eslint`)
3. `npx next typegen`
4. `npm run typecheck` (`tsc --noEmit`)
5. `npm test` (`node --test tests/*.test.mjs`)
6. `npm run build` (`next build`)
