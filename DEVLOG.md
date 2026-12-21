# TokenPilot: Development Log

The main development phases, progress and milestones for TokenPilot.

## December 18, 2026: Cost engine foundation

I started by reviewing and hardening the existing monthly cost calculation. I fixed floating-point precision issues with exact decimal arithmetic, tightened validation for monthly token inputs and invalid numbers, and added automated tests for calculation accuracy and edge cases. This laid the groundwork for reliable cost estimates across multiple workloads.

## December 19, 2026: Multi-provider workloads and AI intake

I added workload entry for six AI provider categories, along with a verified model pricing catalogue that records pricing sources and model tiers. Workload validation and portfolio cost totals followed.

Next came AI-powered extraction of workloads from natural language. I built a server-side intake API with request validation, rate limiting and sanitized errors, and moved the extraction from OpenAI to Groq.

I also finished the first optimization milestone, model cost opportunities, and implemented committed-capacity optimization. Its discount is an illustrative assumption, and this is disclosed explicitly.

## December 20, 2026: Optimization engine and product completion

I added:

- prompt-caching opportunities based on observed, provider-reported cached usage
- provider-specific batch-processing optimization
- an intelligent-routing cost simulation

I then built the Combined Optimization Plan, which evaluates compatible strategies one after another so savings aren't counted twice, and added exact savings reconciliation and handling for stale selections.

Shareable optimization plans are now complete, with validation, workload restoration, recalculation and Open Graph metadata. To finish, I expanded the automated tests, ran linting, type checks and production-build verification, completed the documentation and deployment, and recorded the demo.

## Final project status

| Area | Status |
|---|---|
| Multi-provider workload estimation | Completed |
| AI-powered workload intake | Completed |
| Deterministic cost calculation | Completed |
| Six optimization milestones | Completed |
| Combined optimization planning | Completed |
| Shareable optimization plans | Completed |
| Automated tests and CI | Implemented |
| Documentation | Prepared |
| Deployment | Completed |
| Product demonstration | Recorded |

## Development principles

- AI extracts workload information, and deterministic TypeScript calculates costs.
- Missing usage values are never silently inferred.
- Pricing assumptions and limitations are disclosed.
- Optimization savings aren't counted twice.
- Financial calculations keep decimal accuracy.
- Important functionality is covered by automated tests.