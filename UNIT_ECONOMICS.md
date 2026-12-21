# Unit Economics — TokenPilot

## 1. Overview

Unit economics examines the costs and revenue associated with operating and growing a product.

TokenPilot is currently an early-stage product focused on helping developers understand LLM API costs and explore potential optimization opportunities.

Its immediate priorities are product development, customer discovery, and validating whether developers and businesses find its cost analysis useful enough to pay for.

This document outlines the expected cost structure, potential revenue sources, financial assumptions, and the measurements required to evaluate the sustainability of the business.

## 2. Current Business Stage

TokenPilot is currently an early-stage MVP, not an established revenue-generating business.

Its current position:

- Core workload analysis and optimization features have been implemented.
- The application uses deterministic calculations for cost estimation.
- AI-assisted intake helps extract workload information.
- No paying customers or recurring revenue have been established.
- Willingness to pay for recurring optimization analysis remains unvalidated.

The next business milestone is to validate the product using real developer workloads and determine whether its recommendations provide meaningful financial value.

## 3. Cost Structure

TokenPilot's operating costs can be divided into several categories.

| Cost category | Purpose | Current status |
|---|---|---|
| Hosting | Frontend and backend deployment | Actual recurring cost needs verification |
| Database | Store application data | Actual recurring cost needs verification |
| Domain | Product domain registration and renewal | Record actual renewal cost |
| AI API | Natural-language workload extraction | Usage-dependent; Groq currently configured |
| Development | Building and maintaining the application | Primarily developer time |
| Marketing | Customer acquisition and promotion | No validated acquisition cost yet |
| Payment processing | Collect subscription payments | Gateway availability and fees need verification |

Actual expenses should be recorded using provider invoices and billing dashboards rather than assumed values.

Developer time is also an operating cost, even when the founder does not currently receive a salary.

## 4. Variable Costs

Some operating costs may increase as the number of users grows.

### AI Workload Intake

The AI-assisted intake feature sends user descriptions to an external model provider.

Its variable cost depends on:

- Number of intake requests.
- Input token usage.
- Output token usage.
- Provider pricing and available usage limits.

The application should monitor usage and provider limits as adoption increases.

### Hosting and Database

Infrastructure costs depend on deployment plans, resource usage, database storage, bandwidth, and request volume.

Free hosting tiers can reduce initial expenses, but they should not be treated as a permanent zero-cost operating model.

### Cost per Analysis

The actual cost of processing one workload analysis has not yet been measured.

It should be calculated using:

- AI API cost per intake request.
- Infrastructure cost attributable to analysis requests.
- Any additional third-party service charges.

The cost should be measured across real usage rather than estimated from a single test.

## 5. Potential Revenue Model

TokenPilot may explore a freemium business model.

| Plan | Potential offering |
|---|---|
| Free | Basic workload calculations and selected optimization features |
| Pro | Advanced analysis, saved reports, and historical comparisons |
| Team | Shared workspaces and team-level cost reporting |
| Business | Advanced reporting and integrations |

An initial Pro pricing hypothesis is **$9 per month**.

This is a pricing experiment, not a validated market price or an active subscription offering.

The value proposition must extend beyond a one-time optimization report. Potential recurring value could come from repeated workload analysis, updated pricing information, and future spending alerts.

However, recurring monitoring and automatic alerts are not currently implemented. Their usefulness and willingness to pay must be validated before they become part of the commercial offering.

## 6. Illustrative Break-even Scenario

A break-even calculation helps estimate how many paying customers would be required to cover operating expenses.

For illustration, consider the following assumptions:

| Input | Illustrative value |
|---|---:|
| Monthly Pro price | $9 |
| Exchange-rate assumption | NPR 140 per USD |
| Gross monthly revenue per customer | NPR 1,260 |
| Example payment fee assumption | 3% |
| Example variable cost per customer | NPR 350 |
| Example monthly fixed costs | NPR 10,000 |

These figures are hypothetical planning inputs. They are not verified operating expenses, gateway fees, exchange rates, or measured customer delivery costs.

### Example calculation

Revenue after the assumed 3% payment fee:

\[
1,260 \times (1 - 0.03) = NPR\ 1,222.20
\]

Contribution per paying customer:

\[
1,222.20 - 350 = NPR\ 872.20
\]

Illustrative break-even customer count:

\[
\frac{10,000}{872.20} \approx 11.46
\]

Therefore, approximately **12 paying customers** would be required to cover the hypothetical NPR 10,000 monthly fixed cost under these assumptions.

This scenario excludes taxes, additional foreign-exchange charges, payout fees, founder compensation, and other expenses.

It should not be interpreted as a forecast or proof of profitability.

## 7. Payment Collection and Geographic Considerations

TokenPilot is being developed from Nepal, so collecting international subscription payments is an important business consideration.

Potential payment options require further investigation.

Before selecting a payment provider, the business must verify:

- Whether Nepal-based merchants are eligible.
- Whether international recurring card payments are supported.
- Merchant account and business registration requirements.
- Transaction fees and international card charges.
- Currency conversion and settlement charges.
- Payout currency and payout schedule.

No payment provider or subscription collection method has been confirmed for TokenPilot.

A pricing model should not be considered commercially validated until a practical payment and settlement method is established.

## 8. Customer Acquisition and Retention Assumptions

TokenPilot has not yet established a measured customer acquisition cost or free-to-paid conversion rate.

The initial customer acquisition strategy will focus on developers who directly use LLM APIs and experience difficulty understanding or controlling their API spending.

The following assumptions require validation:

1. Developers have enough API spending to benefit from optimization.
2. They are willing to share usage information for analysis.
3. The estimated savings are meaningful and achievable.
4. They find enough recurring value to return monthly.
5. They are willing to pay for continued access.

A one-time reduction in API spending may not justify an ongoing subscription by itself.

Recurring revenue depends on whether TokenPilot can consistently provide useful information as workloads, usage patterns, and provider pricing change.

These are customer discovery questions, not proven business results.

## 9. Financial Assumptions and Risks

Several factors could affect TokenPilot's future unit economics:

1. AI API usage costs may increase with customer activity.
2. Hosting and database expenses may grow as usage increases.
3. Provider pricing and API limits may change.
4. Free-tier infrastructure may become insufficient.
5. Developers may prefer free tools over paid subscriptions.
6. Customer acquisition may require more time and resources than expected.
7. Payment processing and international settlement may reduce revenue.
8. Customers may not find enough recurring value to maintain subscriptions.
9. Optimization estimates may not translate into actual savings for every workload.

The business model should be evaluated using measured expenses, real customer usage, and willingness-to-pay evidence.

## 10. Future Financial Tracking

The following information should be recorded as the product develops:

| Metric | Measurement |
|---|---|
| Monthly infrastructure cost | Actual provider invoices |
| AI API expense | Actual API usage and billing |
| Cost per analysis | Measured AI and attributable infrastructure costs |
| Monthly active users | Analytics data |
| Paying customers | Confirmed payment records |
| Monthly recurring revenue | Actual subscription revenue |
| Free-to-paid conversion | Paying customers divided by eligible free users |
| Customer acquisition cost | Sales and marketing expenses divided by new paying customers |
| Cost per active user | Operating costs divided by active users |
| Gross margin | Revenue and cost-of-service data |
| Customer retention | Customers remaining subscribed over time |
| Verified customer savings | Before-and-after workload cost comparisons |

Metrics should be reported only when reliable data is available. Unknown values should remain unreported rather than being replaced with assumptions.

## 11. Conclusion

TokenPilot's initial financial strategy is to keep operating expenses controlled while validating product demand.

A freemium model with optional paid features is a possible monetization direction, but pricing, recurring customer value, payment collection, customer acquisition costs, and profitability have not yet been validated.

The immediate business objective is to obtain real workload data, measure actual analysis costs, test willingness to pay, and establish whether developers receive enough recurring value to justify a subscription.

The long-term objective is to build a financially sustainable product based on measurable customer value rather than unverified savings or revenue assumptions.