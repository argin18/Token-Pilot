# TokenPilot — GitHub Copilot Instructions

Before working on TokenPilot, read and follow the project's `AGENTS.md`.

`AGENTS.md` is the shared engineering instruction source for this project.

## General Rules

- Follow the documented architecture and technology decisions.
- Inspect existing implementations before making changes.
- Understand requirements before implementing features.
- Keep changes small, focused, and maintainable.
- Use TypeScript and follow existing coding conventions.
- Avoid modifying unrelated files or introducing unnecessary changes.
- Do not change the architecture without explaining the reason.

## Cost Calculation and Data Integrity

- Never calculate LLM costs using AI. Use deterministic TypeScript calculations.
- Never invent model pricing, benchmarks, or customer research.
- Do not silently assume missing workload values.
- Keep pricing assumptions, eligibility conditions, and limitations explicit.
- Prevent double counting when combining optimization strategies.

## Security and Validation

- Validate external inputs and API requests.
- Keep API keys and secrets server-side.
- Never expose sensitive configuration or credentials in client-side code.
- Handle API errors safely without exposing internal details.

## Testing and Documentation

- Run relevant automated tests, lint, typecheck, and build checks after implementation changes.
- Update documentation when implementation changes require it.
- Do not modify project documentation unnecessarily for unrelated code changes.
- Report checks that were not run rather than claiming they passed.