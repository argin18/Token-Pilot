# TokenPilot – Product Metrics

## 1. Project Overview

TokenPilot is an early-stage LLM cost optimization project developed as part of a six-day entrepreneurial development assignment.

Its purpose is to help developers estimate LLM API expenses, compare model pricing, and explore potential cost optimization strategies.

**Current stage:** Core MVP implementation completed and deployed. Real-world usage, customer validation, and business model validation remain ongoing.

## 2. Product Metrics

| Metric | Current Status |
|---|---|
| Supported provider categories | 6 |
| Optimization milestones | 6 |
| Automated test cases | 92 |
| Test files | 7 |
| AI-assisted workload intake | Implemented |
| Deterministic cost engine | Implemented |
| Combined optimization planning | Implemented |
| Shareable optimization results | Implemented |
| Real-time usage monitoring | Not implemented |
| Production API traffic routing | Not implemented |
| Quality benchmark integration | Not implemented |
| Budget alerts | Not implemented |

*Latest reported test run: 92 passed, 0 failed, and 0 skipped across 7 test files.*

## 3. Supported Provider Categories

TokenPilot currently includes pricing information for:

1. OpenAI
2. Anthropic
3. Google Gemini
4. Mistral
5. DeepSeek
6. Groq

Pricing availability depends on the model and its pricing conditions. Unsupported or conditional pricing is not presented as a confirmed cost estimate.

## 4. Optimization Capabilities

The current implementation includes six optimization milestones:

| Milestone | Capability |
|---|---|
| M1 | Model cost opportunities |
| M2 | Committed capacity |
| M3 | Prompt caching |
| M4 | Batch processing |
| M5 | Intelligent routing simulation |
| M6 | Combined optimization planning |

All cost calculations use deterministic application logic rather than AI-generated cost estimates.

## 5. Engineering Quality Metrics

The latest reported verification included:

- 92 automated tests passing across 7 test files.
- ESLint checks.
- Next.js type generation.
- TypeScript type checking.
- Git diff whitespace checks.
- Webpack and Turbopack production build verification.
- Node.js emitted `MODULE_TYPELESS_PACKAGE_JSON` performance warnings during testing. These warnings did not affect the test results.

These checks validate application logic and build quality. They do not replace browser-based end-to-end testing or production monitoring.

## 6. Business and User Validation Metrics

Customer discovery has provided informal feedback from people with different types of AI usage.

The current research notes include:

- 7 direct LLM API users.
- 2 people primarily using subscription-based AI tools rather than direct APIs.
- 1 additional privacy and security concern shared during research.

These figures describe the research notes, not a statistically representative survey.

Recurring themes included:

- Difficulty understanding API expenses.
- Unexpected spending from retries, agent loops, and large contexts.
- Interest in per-feature and per-project cost visibility.
- Demand for spending alerts and budget controls.
- Interest in quality-aware optimization.
- Concerns about sharing source code, prompts, and usage information.

The research provides early problem-discovery insights, but it does not establish willingness to pay or product-market fit.

## 7. Business Validation Status

The following business assumptions remain unvalidated:

| Business Metric | Current Status |
|---|---|
| Paying customers | None confirmed |
| Monthly recurring revenue | Not established |
| Free-to-paid conversion rate | Not measured |
| Customer acquisition cost | Not measured |
| Verified customer savings | No production savings verified |
| Recurring willingness to pay | Not validated |
| Customer retention | Not measured |
| Unprompted customer referrals | Not validated |
| Cost per completed analysis | Not yet measured |
| Payment collection method | Not confirmed |

TokenPilot currently demonstrates implemented product capabilities, not proven commercial success.

## 8. Metrics to Track After Launch

The following metrics are proposed for future measurement:

| Metric | Purpose |
|---|---|
| Website visitors | Measure product reach |
| Completed cost analyses | Measure core product usage |
| Optimization plans created | Measure feature engagement |
| Shared results | Measure sharing activity |
| Returning users | Measure repeat usage |
| Qualified developer feedback | Understand customer problems |
| Verified potential savings | Evaluate usefulness against real workload data |
| Paying customers | Confirm actual revenue |
| Conversion rate | Measure future monetization |
| Unprompted referrals | Evaluate word-of-mouth potential |

These metrics should only be reported when reliable measurement data is available.

## 9. Current Limitations

TokenPilot does not currently provide:

- Live monitoring of provider API usage.
- Automatic connection to users' provider billing accounts.
- Production traffic routing.
- Automatic model quality evaluation.
- Real-time budget alerts.
- Verified savings from actual production usage.

Optimization results are estimates based on user-provided workload information and available pricing data.

## 10. Measurement Plan

After deployment, the next validation phase will focus on collecting real usage data and customer feedback.

The main questions are:

1. Do developers complete cost analyses using their actual workloads?
2. Which optimization strategies do they find useful?
3. Do the estimated savings influence their decisions?
4. Are developers willing to return for repeated analysis?
5. Would they pay for continued value?
6. Can TokenPilot acquire users through a repeatable, low-cost channel?

Actual operating costs, customer behavior, and payment data should guide future decisions rather than assumptions about product-market fit.

## 11. Conclusion

TokenPilot has completed and deployed its core MVP, including multi-provider cost estimation, six optimization milestones, AI-assisted intake, and combined optimization planning.

The latest reported engineering test suite has 92 passing tests across 7 files.

However, customer willingness to pay, recurring value, acquisition costs, retention, and verified production savings remain unvalidated.

The next stage is focused on real-world usage, customer discovery, and business validation rather than expanding features without evidence of demand.