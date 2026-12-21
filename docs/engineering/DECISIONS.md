# TokenPilot: Engineering Decisions

These are the main technical decisions I made while building TokenPilot, and why.

## 1. AI extracts the workload, code calculates the cost

AI only turns a natural-language description into structured workload information. Deterministic TypeScript handles every cost calculation.

AI-generated calculations can be inconsistent, and financial estimates need to be predictable and reproducible. Keeping the two apart also makes the system easier to test.

## 2. Groq for AI-assisted intake

I use Groq's API to extract workloads from natural language. It gives access to compatible chat-completion models, supports structured extraction, and means the project doesn't depend on the OpenAI API configuration I started with.

## 3. Optimization stays out of the cost engine

Optimization strategies live in their own layer, and the baseline cost calculator is unchanged. This preserves the original calculation behaviour, lets me test each strategy on its own, and should make later optimization features easier to maintain.

## 4. Exact decimal arithmetic

Financial comparisons use exact BigInt-based arithmetic instead of ordinary floating point, which can introduce precision errors. This helps savings reconcile properly and keeps estimates consistent from one calculation to the next.

## 5. No unsupported pricing assumptions

TokenPilot doesn't present unsupported or conditional pricing as confirmed savings. Pricing and eligibility conditions vary between providers, and a misleading estimate could affect a developer's decisions. If something is unknown, it stays marked as unknown.

## 6. No double counting of savings

Savings percentages from separate strategies can't always be added together. TokenPilot applies compatible strategies one after another and measures each one's savings against the updated cost. This gives a more realistic combined estimate, and the combined plan has to reconcile with the final calculated cost.

## 7. Intelligent routing is a simulation

The routing feature estimates cost differences for a traffic distribution that you select explicitly. It doesn't route real production API traffic.

Real routing would need provider integrations and operational infrastructure, while the current MVP is about cost analysis and planning. Calling it a simulation avoids claiming something I haven't built.

## 8. Versioned, validated shareable plans

Users can share their workload and optimization choices through versioned data encoded in a URL. The data is validated before a plan is restored, so unsupported or tampered input isn't trusted. Costs and savings are recalculated, never accepted from the URL.

## 9. Missing information is left to the user

Neither AI extraction nor plan restoration silently invents missing workload values. A wrong assumption can produce a misleading estimate, so users confirm missing information before anything is calculated. Explicit validation also makes the process more transparent.

## 10. Automated testing comes first

I use Node.js's built-in test runner to check the core calculations, validation, API behaviour and optimization logic. The important business logic can be tested without a browser, and the tests help catch regressions as more optimization features are added.

## 11. A focused MVP

For now, TokenPilot covers workload-based cost estimation, optimization planning and shareable results. These are deferred:

- live provider usage monitoring
- automatic production traffic routing
- quality benchmark integration
- real-time budget alerts

Before investing in that infrastructure, I want to find out whether developers actually find workload-based cost analysis and optimization planning useful.

## Conclusion

TokenPilot's calculations are deterministic, its assumptions are visible, and users confirm anything that's missing. Optimization logic can be tested independently, and the product's limits are stated honestly.