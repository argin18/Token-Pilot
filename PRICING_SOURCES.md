# TokenPilot Pricing Sources

All model prices in `lib/pricing/models.ts` are verified against official provider pricing documentation and stored separately from calculation logic. Every price is recorded in **USD per 1,000,000 tokens**.

**Last full verification date:** `2026-12-19`

---

## Verified Provider Rate Cards

### 1. OpenAI
- **Official source:** https://openai.com/api/pricing/
- **Verified date:** `2026-12-19`
- **Baseline scope:** Standard speed, short-context requests ($\le 272{,}000$ input tokens).

| Model | API ID | Input / 1M | Cached Input / 1M | Output / 1M | Notes |
| --- | --- | --- | --- | --- | --- |
| GPT-6.3 Astra | `gpt-6.3-astra` | \$8.00 | \$0.40 | \$40.00 | Long context (>272K) scales to \$16.00 / \$60.00 |
| GPT-6.2 Sol | `gpt-6.2-sol` | \$2.00 | \$0.10 | \$10.00 | Long context (>272K) scales to \$4.00 / \$15.00 |
| GPT-6 Luna | `gpt-6-luna` | \$0.10 | \$0.01 | \$0.50 | Long context (>272K) scales to \$0.20 / \$0.75 |

---

### 2. Anthropic
- **Official source:** https://platform.claude.com/docs/en/about-claude/pricing
- **Verified date:** `2026-12-19`
- **Baseline scope:** Standard synchronous API rates.

| Model | API ID | Input / 1M | Cached Input (Read) / 1M | Output / 1M | Notes |
| --- | --- | --- | --- | --- | --- |
| Claude Opus 5.5 | `claude-opus-5-5` | \$4.00 | \$0.20 | \$20.00 | Thinking tokens bill at output rates |
| Claude Sonnet 5.5 | `claude-sonnet-5-5` | \$2.00 | \$0.10 | \$10.00 | Batch API offers 50% discount |
| Claude Haiku 5.5 | `claude-haiku-5-5` | \$0.10 | \$0.01 | \$0.50 | Prompts $\le 100\text{K}$ tokens (\$0.50 / \$2.50 above 100K) |

---

### 3. Google Gemini
- **Official source:** https://ai.google.dev/gemini-api/docs/pricing
- **Verified date:** `2026-12-19`
- **Baseline scope:** Paid tier (standard synchronous rates, text/image/video input).

| Model | API ID | Input / 1M | Cached Input / 1M | Output / 1M | Notes |
| --- | --- | --- | --- | --- | --- |
| Gemini 3.1 Pro | `gemini-3.1-pro` | \$2.00 | — | \$12.00 | Prompts $\le 200\text{K}$ tokens (\$4.00 / \$18.00 above 200K) |
| Gemini 3.8 Flash | `gemini-3.8-flash` | \$0.75 | — | \$3.75 | Introductory rate through 2026-12-31 (\$1.50 / \$7.50 starting 2027-01-01) |
| Gemini 2.5 Flash-Lite | `gemini-2.5-flash-lite` | \$0.10 | — | \$0.40 | Standard text/image/video rate |

---

### 4. Mistral
- **Official source:** https://mistral.ai/pricing
- **Verified date:** `2026-12-19`
- **Baseline scope:** Standard global pay-as-you-go endpoints (EU-specific routing carries a +10% surcharge).

| Model | API ID | Input / 1M | Cached Input / 1M | Output / 1M | Notes |
| --- | --- | --- | --- | --- | --- |
| Mistral Large 4 | `mistral-large-4` | \$0.70 | \$0.07 | \$2.10 | Supports caching and 50% Batch API discount |
| Mistral Small 4 | `mistral-small-4` | \$0.15 | — | \$0.60 | Supports 50% Batch API discount |
| Ministral 3 (3B) | `ministral-3-3b` | \$0.10 | — | \$0.10 | Edge-optimized lightweight model |

---

### 5. DeepSeek
- **Official source:** https://api-docs.deepseek.com/quick_start/pricing
- **Verified date:** `2026-12-19`
- **Baseline scope:** Peak standard cache-miss rates (Monday–Friday 01:00–04:00 and 06:00–10:00 UTC, excluding select holidays). Off-Peak hours are 50% lower (\$0.66 / \$1.98 for V4 Pro; \$0.15 / \$0.60 for Flash).

| Model | API ID | Input (Peak Miss) / 1M | Cached Input (Peak Hit) / 1M | Output (Peak) / 1M | Notes |
| --- | --- | --- | --- | --- | --- |
| DeepSeek V4 Pro | `deepseek-v4-pro` | \$1.32 | \$0.044 | \$3.96 | Active flagship V4 model |
| DeepSeek Flash | `deepseek-flash` | \$0.30 | \$0.006 | \$1.20 | Active fast/multimodal V4 model |

---

### 6. Groq (Hosted Open-Weight)
- **Official source:** https://groq.com/pricing
- **Prompt caching policy source:** https://console.groq.com/docs/prompt-caching (verified `2026-12-20`)
- **Verified date:** `2026-12-19` (prompt-caching policy verified `2026-12-20`)
- **Baseline scope:** Active self-serve production text models on Groq LPU. Meta Llama 3.3 70B and Llama 3.1 8B are listed under Enterprise / Contact Sales without public self-serve per-token rates and are intentionally omitted rather than inventing prices.

| Model | API ID | Input / 1M | Cached Input / 1M | Output / 1M | Notes |
| --- | --- | --- | --- | --- | --- |
| OpenAI GPT-OSS 120B | `openai/gpt-oss-120b` | \$0.33 | \$0.165 | \$0.71 | Automatic 50% prompt cache discount on provider-reported cached reads; no additional cache-write charge; exact prefix match required |
| OpenAI GPT-OSS 20B | `openai/gpt-oss-20b` | \$0.17 | \$0.085 | \$0.36 | Automatic 50% prompt cache discount on provider-reported cached reads; no additional cache-write charge; exact prefix match required |

---

## Baseline Calculation Policy

- Baseline workload estimates use standard uncached, synchronous input and output rates (`supportsCaching` and `supportsBatch` metadata are tracked for future optimization strategies without prematurely discounting baseline spend).
- No prices are estimated or extrapolated for Enterprise/Contact-Sales models.
