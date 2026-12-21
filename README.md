# TokenPilot

**Understand your LLM API costs. Explore smarter ways to optimize them.**

<https://token-pilot-two.vercel.app/>

**Live Application:** [https://token-pilot-two.vercel.app/](https://token-pilot-two.vercel.app/)

**Demo Video:** [https://drive.google.com/file/d/18KJuyVJdfXZ5UqnGUnp_uYH_AnKR_Ezx/view](https://drive.google.com/file/d/18KJuyVJdfXZ5UqnGUnp_uYH_AnKR_Ezx/view)

TokenPilot is an LLM API cost analysis and optimization planning platform that helps developers estimate workload expenses, compare model pricing across providers, and evaluate potential cost-saving strategies.

Instead of looking at individual model prices, developers can analyze their workloads and explore compatible optimization opportunities through a combined planning engine.

> **Project status:** Early-stage MVP developed as part of a six-day entrepreneurial development assignment. Core implementation is complete; real-world customer savings and commercial viability have not yet been validated.

## The Problem

Building applications with Large Language Models (LLMs) introduces new cost-management challenges.

Developers may struggle to:

- Estimate monthly API expenses across different workloads.
- Compare pricing across multiple providers and models.
- Identify suitable cost optimization opportunities.
- Understand provider-specific caching and batch pricing.
- Combine optimization strategies without double-counting savings.

TokenPilot aims to make these decisions easier through workload-based cost analysis and transparent optimization estimates.

## Key Features

### Workload Analysis

- Manual workload entry.
- AI-assisted workload intake using natural-language descriptions.
- Editable extracted workload information.
- Input validation before cost calculation.

### Multi-Provider Cost Estimation

Compare supported models across six provider categories:

- OpenAI
- Anthropic
- Google Gemini
- Mistral
- DeepSeek
- Groq

### Optimization Opportunities

TokenPilot implements six optimization milestones:

| Milestone | Capability | Purpose |
|---|---|---|
| M1 | Model Cost Opportunities | Compare eligible lower-cost models |
| M2 | Committed Capacity | Explore illustrative committed-capacity discounts |
| M3 | Prompt Caching | Estimate savings using provider-reported cached-input usage |
| M4 | Batch Processing | Evaluate eligible batch-processing pricing |
| M5 | Intelligent Routing | Simulate a selected workload split between models |
| M6 | Combined Optimization Planning | Evaluate compatible strategies sequentially |

### Combined Optimization Planning

The combined planner evaluates compatible optimization strategies in sequence rather than simply adding independent savings estimates.

This helps avoid double-counting and keeps the projected cost calculation consistent with the selected optimization plan.

### Shareable Results

Generate a shareable URL for an optimization plan so that others can review the analysis.

## How It Works

1. **Describe or enter a workload:** Provide the model, provider, token usage, and request volume.
2. **Review workload information:** Confirm manually entered or AI-extracted values.
3. **Calculate baseline costs:** The deterministic calculation engine estimates monthly expenses.
4. **Explore opportunities:** Evaluate available optimization strategies.
5. **Build a combined plan:** Select compatible strategies and compare projected costs.
6. **Share the result:** Generate a link to the optimization plan.

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Validation | Zod |
| AI-assisted intake | Groq API |
| Testing | Node.js built-in test runner |
| Code quality | ESLint, TypeScript |
| CI | GitHub Actions |

## Engineering Approach

### Deterministic Cost Calculations

AI is used for workload information extraction, not financial calculations.

Cost calculations are handled by application logic to keep estimates reproducible and testable.

### Exact Financial Arithmetic

The optimization engine uses exact decimal arithmetic with `BigInt`-based calculations to avoid common floating-point precision issues in financial computations.

### Validation and Eligibility

Optimization opportunities are evaluated using pricing availability, workload information, and provider-specific eligibility conditions.

Unknown or conditional pricing is not treated as confirmed savings.

### Transparent Assumptions

The application communicates important limitations, including illustrative discounts, optimization eligibility, and workload assumptions.

## Getting Started

### Prerequisites

- Node.js 24 or a compatible supported version.
- npm.
- A Groq API key for AI-assisted workload intake.

### Installation

Clone the repository:

```bash
git clone https://github.com/argin18/Token-Pilot.git
cd Token-Pilot
```

Install dependencies:

```bash
npm install
```

### Environment Variables

Create a `.env.local` file in the project root.

```env
GROQ_API_KEY=your_groq_api_key
```

The AI intake model can also be configured using:

```env
GROQ_INTAKE_MODEL=your_supported_groq_model
```

Use the model configured by the project if you do not need to override it.

Never commit API keys or other secrets to GitHub.

### Run Locally

```bash
npm run dev
```

Open:

```text
http://localhost:3000
```

Manual workload calculations do not require an AI API key. AI-assisted intake requires valid Groq API credentials.

## Available Scripts

| Command | Description |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run typecheck` | Run TypeScript type checking |
| `npm run test` | Run automated tests |

Run the test suite:

```bash
npm run test
```

## Testing

The project uses the Node.js built-in test runner.

Latest recorded verification:

- **92 tests passed**
- **0 tests failed**
- **7 test files**

Additional verification includes linting, Next.js type generation, TypeScript type checking, and production build checks.

These tests cover application logic and selected API behavior. They do not replace full browser-based end-to-end testing.

## Project Documentation

Detailed project documentation is organized into two sections.

### Engineering Documentation

| Document | Description |
|---|---|
| [Architecture](docs/engineering/ARCHITECTURE.md) | Application structure and architecture |
| [Build Log](docs/engineering/BUILD_LOG.md) | Development progress and implementation history |
| [Decisions](docs/engineering/DECISIONS.md) | Important technical decisions |
| [Tests](docs/engineering/TESTS.md) | Testing strategy and verification |
| [Pricing Sources](docs/engineering/PRICING_SOURCES.md) | Provider pricing references |
| [Model Tiers](docs/engineering/MODEL_TIERS.md) | Model comparison and tier information |
| [Prompts](docs/engineering/PROMPTS.md) | AI intake prompts and related documentation |
| [Retrospective](docs/engineering/RETRO.md) | Lessons learned and project reflection |

### Business Documentation

| Document | Description |
|---|---|
| [Go-to-Market Strategy](docs/business/GTM.md) | Initial customer acquisition strategy |
| [Unit Economics](docs/business/UNIT_ECONOMICS.md) | Cost structure and financial assumptions |
| [Customer Conversations](docs/business/CUSTOMER_CONVERSATIONS.md) | Customer discovery notes |
| [Landing Page Copy](docs/business/LANDING_COPY.md) | Product positioning and landing page content |
| [Product Metrics](docs/business/METRICS.md) | Engineering metrics and business validation status |

## Current Limitations

TokenPilot currently focuses on cost estimation and optimization planning.

It does not currently provide:

- Live monitoring of provider API usage.
- Automatic connections to provider billing accounts.
- Production API traffic routing.
- Automatic model quality evaluation.
- Real-time spending alerts.
- Guaranteed or independently verified production savings.

Optimization results are estimates based on user-provided workload information and available pricing data. Actual results depend on provider conditions, implementation, and workload behavior.

## Future Direction

Future development may explore:

- Repeated workload analysis.
- Updated provider pricing information.
- Historical cost comparisons.
- Spending insights and alerts.
- Real usage-data integrations.
- Quality-aware optimization evaluation.

These are potential directions and are not represented as completed features.

## Project Objective

TokenPilot was built to explore a practical problem in the growing LLM application ecosystem: understanding and managing API costs.

The project combines frontend development, AI-assisted data extraction, deterministic financial calculations, optimization logic, testing, and early-stage business validation in one working MVP.

**The goal is not simply to show cheaper model prices, but to help developers make more informed decisions about their LLM workloads.**