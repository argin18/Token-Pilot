# AI Prompts and Usage — TokenPilot

## 1. Overview

TokenPilot uses AI to simplify workload input and support the development process.

AI is not responsible for calculating API costs or generating final optimization savings. Those operations are handled by deterministic TypeScript logic.

This document describes the AI-assisted workload intake approach, prompt design principles, and development-time use of AI tools.

## 2. AI-Assisted Workload Intake

### Purpose

Users may not know how to express their LLM usage in structured fields. The AI intake feature allows them to describe their workload in natural language.

The AI model extracts structured workload information that can be reviewed and edited before being added to the calculator.

### Example User Input

> I use Groq GPT-OSS 20B for customer support. Every month, I process around 2 million input tokens and 500,000 output tokens across 10,000 requests.

### Prompt Design Principles

The extraction instructions follow these principles:

1. Extract only information explicitly provided by the user.
2. Do not invent missing token counts, request volumes, prices, or model information.
3. Preserve missing information as missing instead of estimating it.
4. Return structured data matching the expected schema.
5. Keep provider and model identification within the supported catalog.
6. Do not calculate monthly costs or optimization savings.
7. Allow the user to review and correct extracted information before confirmation.

### Structured Output

The extraction process returns workload information such as:

- Provider
- Model
- Workload description or task category
- Monthly input tokens
- Monthly output tokens
- Monthly request count

The returned data is validated before being presented to the user.

### Example System Prompt

```text
You are a structured workload extraction assistant for TokenPilot.

Your task is to extract LLM workload information from the
user's natural-language description.

Rules:
1. Extract only information explicitly provided by the user.
2. Never invent or estimate token counts or request volumes.
3. Leave missing numeric information missing.
4. Identify provider and model only when supported by the
   available catalog.
5. Return data in the required structured format.
6. Do not calculate costs, prices, or optimization savings.
7. Do not assume that a workload qualifies for any
   optimization strategy.
8. The user must review and confirm extracted information.
```

*Note: This is a documentation example of the prompt's core rules, not a claim that it reproduces the complete production prompt verbatim.*

## 3. AI Provider

The workload extraction endpoint uses Groq's API.

| Configuration | Value |
|---|---|
| Provider | Groq |
| Model | `openai/gpt-oss-20b` |
| API endpoint | `https://api.groq.com/openai/v1/chat/completions` |
| Environment variable | `GROQ_API_KEY` |
| Model configuration | `GROQ_INTAKE_MODEL` |

API credentials are stored in environment variables and are not exposed to the client.

## 4. Validation and Safety

AI-generated output is treated as untrusted input.

TokenPilot applies structured validation before accepting extracted workload information.

Important safeguards include:

- Schema validation.
- Numeric input validation.
- Supported provider and model checks.
- Request size restrictions.
- API timeout handling.
- Rate limiting.
- Sanitized error responses.
- Explicit user confirmation.

The AI intake endpoint does not accept user-supplied API keys or arbitrary model endpoints.

## 5. Separation Between AI and Calculation Logic

The application maintains a clear boundary between AI extraction and financial calculations.

| Operation | Responsible component |
|---|---|
| Natural-language understanding | AI model |
| Workload extraction | AI intake service |
| Input validation | TypeScript and Zod |
| Monthly cost calculation | Deterministic cost engine |
| Optimization evaluation | Deterministic optimization modules |
| Combined savings calculation | Combined optimization evaluator |

This separation helps ensure that financial results remain reproducible and testable.

## 6. AI-Assisted Development

AI coding assistants were also used during development to support:

- Architecture discussions.
- Implementation planning.
- Code generation and refactoring.
- Test-case suggestions.
- Error investigation.
- Documentation drafting.
- Independent code reviews.

AI-generated code and recommendations were reviewed against project requirements. Changes were verified using automated tests, linting, TypeScript checks, and production builds.

The developer remained responsible for implementation decisions, integration, testing, and final verification.

## 7. Responsible AI Usage

TokenPilot follows these principles:

- AI should not invent financial data.
- Missing information should remain explicit.
- Users should be able to review extracted data.
- Financial calculations should be deterministic.
- Optimization assumptions should be disclosed.
- AI-generated suggestions should not be presented as guaranteed savings.

## 8. Conclusion

AI makes workload entry easier by converting natural-language descriptions into structured information.

However, TokenPilot deliberately keeps cost calculations and optimization decisions within deterministic application logic. This separation makes the platform easier to test, explain, and maintain.