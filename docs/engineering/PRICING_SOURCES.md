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
- **Batch API source:** https://platform.claude.com/docs/en/build-with-claude/batch-processing (verified `2026-12-20`)
- **Verified date:** `2026-12-19` (Message Batches pricing & constraints verified `2026-12-20`)
- **Baseline scope:** Standard synchronous API rates.

| Model | API ID | Input / 1M | Cached Input (Read) / 1M | Output / 1M | Batch In / Out (1M) | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Claude Opus 5.5 | `claude-opus-5-5` | \$4.00 | \$0.20 | \$20.00 | \$2.00 / \$10.00 | Thinking tokens bill at output rates (and at batch output rate in batches); 24h expiration (max 100K requests / 256 MB); batch & caching may stack |
| Claude Sonnet 5.5 | `claude-sonnet-5-5` | \$2.00 | \$0.10 | \$10.00 | \$1.00 / \$5.00 | 24h expiration (max 100K requests / 256 MB); batch & caching may stack |
| Claude Haiku 5.5 | `claude-haiku-5-5` | \$0.10 | \$0.01 | \$0.50 | — (conditional) | Prompts $\le 100\text{K}$ tokens (\$0.50 / \$2.50 above 100K; batch unavailable due to unrecorded prompt size) |

---

### 3. Google Gemini
- **Official pricing source:** https://aistudio.google.com/docs/pricing (canonical URL; `ai.google.dev/gemini-api/docs/pricing` redirects here)
- **Batch API source:** https://aistudio.google.com/docs/batch-api (canonical URL; verified `2026-12-20`)
- **Verified date:** `2026-12-19` (Batch API rates & access limits verified `2026-12-20`)
- **Baseline scope:** Paid tier (standard synchronous rates, text/image/video input).

| Model | API ID | Input / 1M | Cached Input / 1M | Output / 1M | Batch In / Out (1M) | Notes |
| --- | --- | --- | --- | --- | --- | --- |
| Gemini 3.1 Pro | `gemini-3.1-pro` | \$2.00 | — | \$12.00 | — (conditional) | Prompts $\le 200\text{K}$ tokens (\$4.00 / \$18.00 above 200K; batch unavailable due to unrecorded context size) |
| Gemini 3.8 Flash | `gemini-3.8-flash` | \$0.75 | — | \$3.75 | — (conditional) | Introductory rate through 2026-12-31 (\$1.50 / \$7.50 starting 2027-01-01; batch unavailable) |
| Gemini 2.5 Flash-Lite | `gemini-2.5-flash-lite` | \$0.10 | — | \$0.40 | \$0.05 / \$0.20 | 24h turnaround target (inline <20 MB / `.jsonl` $\le 2\text{ GB}$); account-access restriction: may require prior usage history; cached tokens use standard context-caching rates (no batch discount) |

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
- **Verified date:** `2026-12-19` (Batch availability re-verified `2026-12-20`)
- **Baseline scope:** Peak standard cache-miss rates (Monday–Friday 01:00–04:00 and 06:00–10:00 UTC, excluding select holidays). Off-Peak hours are 50% lower (\$0.66 / \$1.98 for V4 Pro; \$0.15 / \$0.60 for Flash). DeepSeek does **not** offer a Batch API; time-of-day Off-Peak pricing is distinct from asynchronous batch processing (`supportsBatch: false`).

| Model | API ID | Input (Peak Miss) / 1M | Cached Input (Peak Hit) / 1M | Output (Peak) / 1M | Notes |
| --- | --- | --- | --- | --- | --- |
| DeepSeek V4 Pro | `deepseek-v4-pro` | \$1.32 | \$0.044 | \$3.96 | Active flagship V4 model |
| DeepSeek Flash | `deepseek-flash` | \$0.30 | \$0.006 | \$1.20 | Active fast/multimodal V4 model |

---

### 6. Groq (Hosted Open-Weight)
- **Individual model pricing & specification sources:**
  - `groq/gpt-oss-120b` (Groq API ID: `openai/gpt-oss-120b`): https://console.groq.com/docs/model/openai/gpt-oss-120b
  - `groq/gpt-oss-20b` (Groq API ID: `openai/gpt-oss-20b`): https://console.groq.com/docs/model/openai/gpt-oss-20b
- **Prompt caching policy source:** https://console.groq.com/docs/prompt-caching (verified `2026-12-20`)
- **Batch API source:** https://console.groq.com/docs/batch (verified `2026-12-20`)
- **Verified date:** `2026-12-19` (prompt-caching and Batch API policies verified `2026-12-20`)
- **Baseline scope:** Active self-serve production text models on Groq LPU. Meta Llama 3.3 70B and Llama 3.1 8B are listed under Enterprise / Contact Sales without public self-serve per-token rates and are intentionally omitted rather than inventing prices. Internal catalog IDs (`groq/gpt-oss-120b`, `groq/gpt-oss-20b`) map to Groq API model IDs `openai/gpt-oss-120b` and `openai/gpt-oss-20b`.

| Model (Catalog ID / Groq API ID) | Input / 1M | Cached Input / 1M | Output / 1M | Batch In / Out (1M) | Notes |
| --- | --- | --- | --- | --- | --- |
| OpenAI GPT-OSS 120B (`groq/gpt-oss-120b` · `openai/gpt-oss-120b`) | \$0.33 | \$0.165 | \$0.71 | \$0.165 / \$0.355 | Prompt cache: 50% discount on reported cached reads (exact prefix match). Batch API: 24h–7d window, max 50K lines / 200 MB `.jsonl`, Developer plan required; batch does not stack with prompt caching |
| OpenAI GPT-OSS 20B (`groq/gpt-oss-20b` · `openai/gpt-oss-20b`) | \$0.17 | \$0.085 | \$0.36 | \$0.085 / \$0.18 | Prompt cache: 50% discount on reported cached reads (exact prefix match). Batch API: 24h–7d window, max 50K lines / 200 MB `.jsonl`, Developer plan required; batch does not stack with prompt caching |

---

## Baseline Calculation Policy

- Baseline workload estimates use standard uncached, synchronous input and output rates (`supportsCaching` and `supportsBatch` metadata are tracked for future optimization strategies without prematurely discounting baseline spend).
- No prices are estimated or extrapolated for Enterprise/Contact-Sales models.
