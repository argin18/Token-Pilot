# TokenPilot Model Tiers

Models in `lib/pricing/models.ts` are organized into three capability/cost tiers (`flagship`, `mid-tier`, `small`) to help users categorize workloads without implying strict cross-provider quality equivalence.

## Tier Definitions

1. **Flagship (`flagship`)**: Highest-reasoning, general frontier models intended for complex multi-step reasoning, coding, and high-stakes synthesis.
2. **Mid-tier (`mid-tier`)**: Balanced cost/performance workhorse models suited for production chat, RAG, and everyday code/text workflows.
3. **Small / Cost-optimized (`small`)**: High-throughput, low-latency, lowest-cost models suited for classification, extraction, routing, and high-volume tasks.

---

## Provider Tier Mapping (Verified 2026-12-19)

| Provider | Flagship | Mid-tier | Small / Cost-optimized | Notes |
| --- | --- | --- | --- | --- |
| **OpenAI** | GPT-6.3 Astra | GPT-6.2 Sol | GPT-6 Luna | Full 3-tier coverage |
| **Anthropic** | Claude Opus 5.5 | Claude Sonnet 5.5 | Claude Haiku 5.5 | Full 3-tier coverage |
| **Google Gemini** | Gemini 3.1 Pro | Gemini 3.8 Flash | Gemini 2.5 Flash-Lite | Full 3-tier coverage |
| **Mistral** | Mistral Large 4 | Mistral Small 4 | Ministral 3 (3B) | Full 3-tier coverage |
| **DeepSeek** | DeepSeek V4 Pro | — | DeepSeek Flash | DeepSeek currently ships 2 active V4 models; no separate 3rd tier is invented |
| **Groq** | — | OpenAI GPT-OSS 120B | OpenAI GPT-OSS 20B | Includes only active self-serve production text models with published rates; Enterprise-only Llama 3.x models omitted |

---

## Quality Equivalence Disclaimer

Tier labels indicate relative positioning within each provider's lineup and cost bracket. They do **not** assert identical benchmark performance or output quality across providers.
