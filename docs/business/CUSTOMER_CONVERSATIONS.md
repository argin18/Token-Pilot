# Customer Conversations

## 1. Overview

I collected feedback from developers and other AI tool users to understand the problems they face in managing LLM API costs. I wanted to find out whether developers need a dedicated tool for estimating, monitoring and optimizing that spending.

- Method: informal questionnaire and written responses
- Participants mentioned: 10
- Direct API users identified: 7
- Non-API subscription users: 2
- Additional feedback: 1 privacy and security concern
- Conversation date: not recorded

This was an informal qualitative exercise, not a statistically representative survey.

## 2. Participant Feedback

### Participant 1: Ayush Lamsal

Ayush works on RAG, classification and agent-based projects, using Anthropic, OpenAI and Google models. He compares models against what each task needs, checks provider dashboards, logs token usage per request and tags usage by feature in his own code.

The dashboards don't clearly show him which application feature costs the most. Retry loops and long contexts can push costs up unexpectedly, and repeated conversation history and bloated prompts add to the bill.

He was interested in TokenPilot, as long as it uses real usage data instead of generic savings estimates. He asked for a per-feature cost breakdown, spending alerts and optimization recommendations backed by quality evaluations.

Takeaway: developers need to cut costs without losing response quality.

### Participant 2: Yaman Tamang

Yaman builds chat and agent features into products. He uses multiple providers with a primary and a fallback model, checks provider dashboards and spending limits, and puts quality ahead of price.

One user request can set off many API calls through agent tool-calling loops, and he can't see spending per user. He was interested in using TokenPilot to estimate costs before launching a feature, and asked for per-user and per-feature tracking, what-if cost simulation and simple integration with minimal setup.

Takeaway: developers want to know the expected monthly cost before they release an AI feature.

### Participant 3: Bikash Gayali

Bikash uses one main API provider for coding and debugging and checks the billing page occasionally. His usage is fairly small, so cost isn't a major problem for him right now.

He saw TokenPilot as nice to have, not something he needs at his current usage. He would want free access for small usage and no setup.

Takeaway: without a strong free offering, small-scale developers may be hard to turn into paying customers.

### Participant 4: Sagar

Sagar raised a privacy and security concern: he would hesitate to hand API keys to a cost optimization tool or let it access his prompts.

Takeaway: privacy and security can directly affect adoption. TokenPilot should clearly explain what data it collects and whether it needs API keys or prompt access.

### Participant 5: Sujit

Sujit generates components and refactors code. He has one main provider, switches models depending on the task and checks the provider dashboard occasionally.

Including the entire codebase in prompts again and again can raise his costs, and a total spending figure doesn't tell him why they went up. He might be interested in TokenPilot if it explains what's behind spending changes. He asked for simple weekly summaries and email or Slack notifications.

Takeaway: developers may prefer automated reports and notifications to another dashboard.

### Participant 6: Shrinkhala

Shrinkhala uses AI features in design tools and chat apps through flat-priced subscriptions and has no direct API access. Since she doesn't manage API spending herself, she isn't a target user.

Takeaway: TokenPilot's initial market should be people and teams who pay for LLM API usage.

### Participant 7: Manish

Manish uses image-generation tools and LLM apps through subscriptions and keeps an eye on his credits and usage limits. Credits can run out faster than he expects when he iterates on images repeatedly.

He isn't a direct target user, but noted that similar visibility could help studios that buy API access.

Takeaway: credit tracking is a related problem, but TokenPilot should stay focused on API costs at first.

### Participant 8: Sailesh

Sailesh uses one provider for CSS/JavaScript debugging and test generation, and checks the billing page occasionally. Large files in his prompts drive costs up faster than he expects.

He said TokenPilot could be useful, but only if it's free and takes very little setup.

Takeaway: prompt size and setup complexity matter to individual developers.

### Participant 9: Sandeep

Sandeep uses two providers for design reviews, test generation and documentation, with cheaper models for routine tasks. He checks dashboards and monthly invoices.

He has limited visibility into what the team spends, and automated CI jobs can create unexpected API costs. He was interested in team-level visibility and budget alerts, and asked for cost breakdowns by project or CI job, team spending views and alerts when spending spikes.

Takeaway: teams need to trace costs to projects and automated workflows.

### Participant 10: Supridika

Supridika uses one provider for debugging, query tuning and security reviews, and checks billing pages and spending caps. Her main concern is the privacy of prompts that contain code and database query plans.

She might be interested in alerts and hard budget limits. She also wants to know clearly whether TokenPilot reads prompts or only token usage and metadata.

Takeaway: being open about privacy and offering cost controls both matter for adoption.

## 3. Common Problems

These problems kept coming up among the direct API users.

| Problem | What I heard |
|---|---|
| Limited cost visibility | Provider dashboards don't always show which feature or project is spending money. |
| Unexpected spending | Retries, long contexts, agent loops and CI jobs can increase usage. |
| Choosing a model | Developers weigh quality against price. |
| No cost attribution | They want per-user, per-feature and per-project breakdowns. |
| Privacy concerns | They hesitate to share API keys or prompt content. |
| Monitoring gaps | Some only check billing pages occasionally. |
| Integration friction | They prefer free, simple, low-setup tools. |

## 4. Feature Requests and Opportunities

The conversations point to these possible improvements:

1. Per-feature cost tracking, to show which features cost the most.
2. Budget alerts when API spending rises unexpectedly.
3. What-if simulation of monthly costs at different usage levels.
4. Model recommendations supported by evaluation results.
5. Team analytics that break spending down by project, user or CI workflow.
6. Weekly summaries by email or Slack.
7. A privacy-first design that explains data handling and avoids unnecessary access to sensitive prompts or API keys.
8. Easier integration with less setup.

These are research opportunities. Not all of them are implemented today.

## 5. Product Validation

There is early evidence that managing LLM API costs is a real problem, especially for developers building AI products and agent workflows.

Interest depends on how much people use the APIs. Those with multiple models and production workloads were more interested, while those with small usage generally saw optimization as nice to have. Team users stressed the need to see spending by project. Unclear data access could stop people from adopting the tool.

One point matters in particular: a lower token price doesn't automatically mean a lower total cost. Model quality, retries and extra API calls count too.

## 6. Decisions for TokenPilot

The initial direction is still deterministic LLM cost estimation and optimization.

The current focus is:

- multi-provider workload cost estimation
- model cost comparison
- prompt caching and batch-processing opportunities
- intelligent routing simulations
- combined optimization planning
- shareable optimization results

Possible future improvements are:

- real usage-data integrations
- per-feature and per-project analytics
- budget alerts
- quality-aware model evaluation
- automated reports
- team-level cost monitoring

TokenPilot shouldn't claim real-time monitoring, production routing or quality validation until those are actually built.

## 7. Limitations

The sample was small and informal, and participants weren't randomly selected. Some responses came from people who don't directly manage LLM API expenses. Interest in a proposed product doesn't show that someone will pay for it, and I didn't validate any pricing or payment commitment. These are individual experiences and shouldn't be generalized to all developers.

## 8. Conclusion

These conversations showed me that the problem is broader than finding cheaper models. Developers want to understand where their money goes, predict future spending, avoid surprise costs and optimize usage without hurting output quality.

That supports TokenPilot's direction and shows where it could go next, particularly usage visibility, privacy and budget monitoring.