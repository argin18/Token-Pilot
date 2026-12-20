# Customer Conversations

## 1. Overview

To understand the problems developers face when managing LLM API costs, I collected feedback from developers and other AI tool users.

The objective was to validate whether developers need a dedicated tool for estimating, monitoring, and optimizing LLM API spending.

**Research method:** Informal questionnaire and written responses  
**Participants mentioned:** 10  
**Direct API users identified:** 7  
**Non-API subscription users:** 2  
**Additional feedback:** 1 privacy and security concern  
**Conversation date:** Not recorded

*Note: This was an informal qualitative research exercise, not a statistically representative survey.*

## 2. Participant Feedback

### Participant 1: Ayush Lamsal

**Usage:** RAG, classification, and agent-based projects.

**Current approach:**
- Uses Anthropic, OpenAI, and Google models.
- Compares models based on task requirements.
- Checks provider dashboards and logs token usage per request.
- Tags usage by feature in custom code.

**Main problems:**
- Provider dashboards do not clearly show which application feature consumes the most money.
- Retry loops and long contexts can unexpectedly increase costs.
- Repeated conversation history and bloated prompts increase spending.

**Reaction to TokenPilot:** Interested, provided it uses real usage data rather than generic savings estimates.

**Requested features:**
- Per-feature cost breakdown.
- Spending alerts.
- Optimization recommendations supported by quality evaluations.

**Key learning:** Developers need cost optimization without sacrificing response quality.

### Participant 2: Yaman Tamang

**Usage:** Chat and agent features in products.

**Current approach:**
- Uses multiple providers with a primary and fallback model.
- Checks provider dashboards and spending limits.
- Prioritizes quality before price.

**Main problems:**
- Agent tool-calling loops can generate many API calls from one user request.
- Per-user spending visibility is missing.

**Reaction to TokenPilot:** Interested in estimating costs before launching a feature.

**Requested features:**
- Per-user and per-feature cost tracking.
- What-if cost simulation.
- Simple integration with minimal setup.

**Key learning:** Developers want to understand expected monthly costs before releasing AI-powered features.

### Participant 3: Bikash Gayali

**Usage:** Coding and debugging with one main API provider.

**Current approach:**
- Uses a single provider.
- Checks the billing page occasionally.

**Main problems:** No major cost problems currently because usage is relatively small.

**Reaction to TokenPilot:** Considered a nice-to-have rather than a necessity at the current usage level.

**Requested features:**
- Free access for small usage.
- Zero-setup experience.

**Key learning:** Small-scale developers may be difficult to convert into paying customers without a strong free offering.

### Participant 4: Sagar

**Feedback:** Raised a privacy and security concern.

**Main concern:** Hesitation about providing API keys or allowing a cost optimization tool to access prompts.

**Key learning:** Privacy and security can directly influence adoption. TokenPilot should clearly explain what data it collects and whether it requires API keys or prompt access.

### Participant 5: Sujit

**Usage:** Component generation and code refactoring.

**Current approach:**
- Uses one main provider.
- Switches between models depending on the task.
- Checks the provider dashboard occasionally.

**Main problems:**
- Repeatedly including an entire codebase in prompts can increase costs.
- Total spending alone does not explain why costs increased.

**Reaction to TokenPilot:** Potentially interested if it explains the reasons behind spending changes.

**Requested features:**
- Simple weekly spending summaries.
- Email or Slack notifications.

**Key learning:** Developers may prefer automated reports and notifications instead of another dashboard.

### Participant 6: Shrinkhala

**Usage:** AI features inside design tools and chat applications, without direct API access.

**Current approach:** Uses subscription-based products with flat pricing.

**Reaction to TokenPilot:** Not a target user because she does not directly manage API spending.

**Key learning:** TokenPilot should focus its initial target market on people and teams paying for LLM API usage.

### Participant 7: Manish

**Usage:** Image-generation tools and LLM applications through subscriptions.

**Current approach:** Monitors subscription credits and usage limits.

**Main problem:** Credits can run out faster than expected during repeated image-generation iterations.

**Reaction to TokenPilot:** Not a direct target user, but noted that similar visibility could help studios purchasing API access.

**Key learning:** Credit tracking is a related problem, but TokenPilot's initial positioning should remain focused on API costs.

### Participant 8: Sailesh

**Usage:** CSS/JavaScript debugging and test generation.

**Current approach:**
- Uses one provider.
- Checks the billing page occasionally.

**Main problem:** Large files included in prompts increase costs faster than expected.

**Reaction to TokenPilot:** Potentially useful, but only if it is free and requires very little setup.

**Key learning:** Prompt size and setup complexity matter to individual developers.

### Participant 9: Sandeep

**Usage:** Design reviews, test generation, and documentation.

**Current approach:**
- Uses two providers.
- Uses cheaper models for routine tasks.
- Checks dashboards and monthly invoices.

**Main problems:**
- Limited visibility into team-level spending.
- Automated CI jobs can generate unexpected API costs.

**Reaction to TokenPilot:** Interested in team-level visibility and budget alerts.

**Requested features:**
- Cost breakdown by project or CI job.
- Team-level spending visibility.
- Alerts when spending spikes.

**Key learning:** Teams need cost attribution across projects and automated workflows.

### Participant 10: Supridika

**Usage:** Debugging, query tuning, and security reviews.

**Current approach:**
- Uses one provider.
- Checks billing pages and spending caps.

**Main concern:** Privacy of prompts containing code and database query plans.

**Reaction to TokenPilot:** Potentially interested in alerts and hard budget limits.

**Requested features:**
- Spending alerts.
- Hard budget limits.
- Clear information about whether TokenPilot accesses prompts or only token usage and metadata.

**Key learning:** Privacy transparency and cost controls are important adoption factors.

## 3. Common Problems Identified

Across the direct API users, several recurring problems appeared.

| Problem | Evidence from conversations |
|---|---|
| Limited cost visibility | Provider dashboards do not always explain which feature or project consumes money. |
| Unexpected spending | Retries, long contexts, agent loops, and CI jobs can increase usage. |
| Model selection difficulty | Developers compare quality and price before choosing models. |
| Lack of cost attribution | Per-user, per-feature, and per-project breakdowns are desired. |
| Privacy concerns | Developers are hesitant to share API keys or prompt content. |
| Monitoring gaps | Some developers only check billing pages occasionally. |
| Integration friction | Developers prefer free, simple, and low-setup solutions. |

## 4. Feature Requests and Opportunities

The conversations suggest these potential product improvements:

1. **Per-feature cost tracking:** Identify which application features consume the most money.
2. **Budget alerts:** Notify users when API spending increases unexpectedly.
3. **What-if simulation:** Estimate monthly costs at different usage levels.
4. **Quality-aware optimization:** Support model recommendations with evaluation results.
5. **Team-level analytics:** Break down spending by project, user, or CI workflow.
6. **Automated reports:** Provide weekly summaries through email or Slack.
7. **Privacy-first design:** Clearly communicate data handling and avoid unnecessary access to sensitive prompts or API keys.
8. **Easy integration:** Reduce setup effort for developers.

These are research opportunities, not claims that all features are currently implemented.

## 5. Product Validation

The conversations provide early evidence that LLM API cost management is a real problem for developers, particularly those building AI-powered products and agent workflows.

However, interest varies by usage level:

- Developers with multiple models and production workloads expressed stronger interest.
- Developers with small API usage generally considered cost optimization a nice-to-have.
- Team-level users highlighted the importance of project-level spending visibility.
- Privacy concerns may prevent adoption if data access is unclear.

A particularly important insight is that lower token prices do not automatically mean lower overall costs. Model quality, retries, and additional API calls must also be considered.

## 6. Decisions for TokenPilot

Based on the feedback, the initial product direction remains focused on deterministic LLM cost estimation and optimization.

The research suggests the following priorities:

**Current focus:**
- Multi-provider workload cost estimation.
- Model cost comparison.
- Prompt caching and batch-processing opportunities.
- Intelligent routing simulations.
- Combined optimization planning.
- Shareable optimization results.

**Potential future improvements:**
- Real usage-data integrations.
- Per-feature and per-project analytics.
- Budget alerts.
- Quality-aware model evaluation.
- Automated reports.
- Team-level cost monitoring.

TokenPilot should not claim to provide real-time monitoring, production routing, or quality validation until those capabilities are actually implemented.

## 7. Limitations

- This was a small, informal sample.
- Participants were not randomly selected.
- Some responses came from people who do not directly manage LLM API expenses.
- Interest in a proposed product does not prove willingness to pay.
- No pricing or payment commitment was validated.
- The findings represent individual experiences and should not be generalized to all developers.

## 8. Conclusion

The conversations helped identify a broader problem than simply finding cheaper LLM models.

Developers want to understand where their money goes, predict future spending, prevent unexpected costs, and optimize usage without compromising output quality.

This feedback supports TokenPilot's direction while highlighting important opportunities for future development, especially usage visibility, privacy, and budget monitoring.