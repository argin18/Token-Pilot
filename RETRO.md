# Project Retrospective — TokenPilot

## 1. Introduction

TokenPilot was developed as an LLM API cost optimization platform to help developers and businesses understand their AI workload expenses and explore possible ways to reduce them.

The project involved more than building a cost calculator. It required researching provider pricing, handling different optimization policies, validating user inputs, and ensuring that projected savings were calculated consistently.

This retrospective summarizes the main technical challenges, decisions, lessons, and areas for future improvement.

## 2. Major Challenges and Solutions

### 2.1 Keeping Cost Calculations Deterministic

One of the most important decisions was separating AI-assisted workload extraction from actual cost calculation.

AI can help users describe their workloads and extract structured information, but it should not decide the final costs.

**Solution:** A deterministic TypeScript calculation engine was implemented. All cost calculations are performed using application logic rather than AI-generated estimates.

**Lesson:** AI is useful for understanding user input, but financial calculations should rely on explicit data and predictable logic.

### 2.2 Handling Monetary Precision

Ordinary JavaScript floating-point arithmetic can introduce precision errors when working with decimal prices and monetary calculations.

**Solution:** Exact decimal arithmetic using scaled integers and `BigInt` was implemented for the important calculation paths.

**Lesson:** Small precision errors can become misleading when presenting financial results. Monetary calculations need deliberate handling.

### 2.3 AI Provider and API Limitations

During development, the OpenAI API returned a credit-balance error. Continuing with that provider required additional API credits, which were not available.

**Solution:** The workload-intake implementation was adapted to use Groq's API with the `openai/gpt-oss-20b` model. The extraction and validation architecture was retained.

**Lesson:** Applications should avoid unnecessary dependence on one external provider. A clear provider boundary makes future changes easier.

### 2.4 Changing Provider Pricing Structures

LLM providers have different pricing policies. Some prices depend on context length, region, usage conditions, model availability, or special billing programs.

**Solution:** The pricing catalog records model-specific pricing information and applicability. Conditional or unsupported pricing is not treated as a universally available rate.

**Lesson:** A lower published price does not automatically mean that a workload qualifies for it. Pricing assumptions and eligibility must be visible.

### 2.5 Avoiding Double-Counting Savings

Applying several optimization strategies independently can produce misleading results if their standalone savings are simply added together.

For example, model changes, caching, batch processing, and commercial discounts may have overlapping assumptions or incompatible pricing rules.

**Solution:** Six optimization milestones were developed, followed by a combined optimization evaluator that applies compatible strategies sequentially. Each step calculates savings from the remaining cost rather than repeatedly comparing against the original baseline.

**Lesson:** Optimization opportunities must be evaluated as a coherent plan, not as independent savings figures added together.

### 2.6 Handling Optimization Eligibility

Not every workload qualifies for every optimization.

Examples include asynchronous batch requirements, provider-specific caching support, and committed-capacity eligibility.

**Solution:** Explicit eligibility states and user-provided information were introduced. Unsupported or incomplete scenarios are identified rather than silently assumed to be eligible.

**Lesson:** Showing why an optimization is unavailable is more useful and trustworthy than displaying an attractive but unsupported savings estimate.

## 3. Important Technical Decisions

The following decisions shaped the project:

| Decision | Reason |
|---|---|
| Deterministic cost engine | Keep financial calculations predictable |
| AI-assisted intake | Make workload entry easier |
| Structured validation | Reject incomplete or invalid data |
| Exact monetary arithmetic | Reduce precision errors |
| Provider-specific pricing catalog | Represent different billing policies |
| Separate optimization evaluators | Keep strategies independently testable |
| Sequential combined planning | Avoid double-counting savings |
| Explicit assumptions and limitations | Improve transparency |

## 4. Development and Testing Lessons

Developing the optimization milestones demonstrated the importance of testing more than the expected successful scenario.

Important testing areas included:

- Zero-token and zero-cost workloads.
- Invalid numeric values.
- Missing pricing information.
- Unsupported optimization strategies.
- Conditional pricing.
- Incompatible strategy combinations.
- Changes to workloads after optimization selections.
- Exact equality between incremental and total savings.

The project uses automated tests, linting, TypeScript checks, and production builds to verify changes.

The final reported automated test run after the sixth milestone contained 87 passing tests across six test files.

## 5. What Could Be Improved

Although the core implementation is complete, several improvements remain possible:

1. **More provider coverage:** Add and maintain additional models as provider pricing changes.
2. **Automated pricing updates:** Introduce a reliable process for monitoring and updating pricing information.
3. **Browser-based testing:** Add end-to-end tests for important user journeys.
4. **Model suitability evidence:** Integrate reliable benchmarks and workload-specific quality evaluation before recommending model changes.
5. **Production routing integration:** Extend the current routing simulation into an optional real routing solution.
6. **Usage-based validation:** Compare projected costs against actual provider billing data.
7. **More customer research:** Validate the product's usefulness with developers and businesses using LLM APIs.

## 6. Final Reflection

Building TokenPilot helped demonstrate that an optimization product needs more than a collection of cost-saving formulas.

Pricing accuracy, eligibility rules, transparent assumptions, validation, and careful handling of combined strategies are equally important.

The biggest technical lesson was that optimization results should be explainable and reproducible. A user should be able to understand how a projected saving was calculated and what assumptions affect that result.

The project provides a foundation for further development, customer validation, and future integration with real-world LLM usage data.