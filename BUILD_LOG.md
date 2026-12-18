# TokenPilot Build Log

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
