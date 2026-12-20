export type ProviderId =
  | "openai"
  | "anthropic"
  | "google_gemini"
  | "mistral"
  | "deepseek"
  | "groq";

export type ModelTier = "flagship" | "mid-tier" | "small";

export type ProviderDefinition = {
  id: ProviderId;
  name: string;
  categoryLabel: string;
  pricingUrl: string;
};

export type ModelPricing = {
  id: string;
  provider: ProviderId;
  name: string;
  apiModelId: string;
  tier: ModelTier;
  inputPricePerMillion: number;
  outputPricePerMillion: number;
  cachedInputPricePerMillion: number | null;
  promptCaching?: {
    cacheWritePricing: "no_additional_charge";
    sourceUrl: string;
    verifiedAt: string;
    requirements: readonly string[];
  };
  batchProcessing?: {
    inputPricePerMillion: number;
    outputPricePerMillion: number;
    completionWindow: string;
    sourceUrl: string;
    pricingSourceUrl: string;
    verifiedAt: string;
    cachingInteraction: string;
    requirements: readonly string[];
  };
  supportsCaching: boolean;
  supportsBatch: boolean;
  currency: "USD";
  unit: "per_1m_tokens";
  sourceUrl: string;
  verifiedAt: string;
  pricingNotes?: string;
  pricingApplicability?: {
    status: "conditional";
    reason: string;
  };
};

export const MODEL_TIERS: readonly { id: ModelTier; label: string }[] = [
  { id: "flagship", label: "Flagship" },
  { id: "mid-tier", label: "Mid-tier" },
  { id: "small", label: "Small / Cost-optimized" },
];

export const PROVIDERS: readonly ProviderDefinition[] = [
  {
    id: "openai",
    name: "OpenAI",
    categoryLabel: "Proprietary Frontier",
    pricingUrl: "https://openai.com/api/pricing/",
  },
  {
    id: "anthropic",
    name: "Anthropic",
    categoryLabel: "Proprietary Frontier",
    pricingUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
  },
  {
    id: "google_gemini",
    name: "Google Gemini",
    categoryLabel: "Proprietary Multimodal",
    pricingUrl: "https://ai.google.dev/gemini-api/docs/pricing",
  },
  {
    id: "mistral",
    name: "Mistral",
    categoryLabel: "Proprietary & Open-Weight",
    pricingUrl: "https://mistral.ai/pricing",
  },
  {
    id: "deepseek",
    name: "DeepSeek",
    categoryLabel: "Value Frontier",
    pricingUrl: "https://api-docs.deepseek.com/quick_start/pricing",
  },
  {
    id: "groq",
    name: "Groq",
    categoryLabel: "Hosted Open-Weight",
    pricingUrl: "https://groq.com/pricing",
  },
];

export const MODEL_CATALOG: readonly ModelPricing[] = [
  // OpenAI (verified 2026-12-19, standard speed, short context <= 272K input tokens)
  {
    id: "openai/gpt-6.3-astra",
    provider: "openai",
    name: "GPT-6.3 Astra",
    apiModelId: "gpt-6.3-astra",
    tier: "flagship",
    inputPricePerMillion: 8,
    outputPricePerMillion: 40,
    cachedInputPricePerMillion: 0.4,
    supportsCaching: true,
    supportsBatch: true,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://openai.com/api/pricing/",
    verifiedAt: "2026-12-19",
    pricingNotes: "Standard short-context rate (<= 272K input tokens).",
    pricingApplicability: {
      status: "conditional",
      reason: "The listed rate applies to input contexts <= 272K; per-request context usage is not recorded.",
    },
  },
  {
    id: "openai/gpt-6.2-sol",
    provider: "openai",
    name: "GPT-6.2 Sol",
    apiModelId: "gpt-6.2-sol",
    tier: "mid-tier",
    inputPricePerMillion: 2,
    outputPricePerMillion: 10,
    cachedInputPricePerMillion: 0.1,
    supportsCaching: true,
    supportsBatch: true,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://openai.com/api/pricing/",
    verifiedAt: "2026-12-19",
    pricingNotes: "Standard short-context rate (<= 272K input tokens).",
    pricingApplicability: {
      status: "conditional",
      reason: "The listed rate applies to input contexts <= 272K; per-request context usage is not recorded.",
    },
  },
  {
    id: "openai/gpt-6-luna",
    provider: "openai",
    name: "GPT-6 Luna",
    apiModelId: "gpt-6-luna",
    tier: "small",
    inputPricePerMillion: 0.1,
    outputPricePerMillion: 0.5,
    cachedInputPricePerMillion: 0.01,
    supportsCaching: true,
    supportsBatch: true,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://openai.com/api/pricing/",
    verifiedAt: "2026-12-19",
    pricingNotes: "Standard short-context rate (<= 272K input tokens).",
    pricingApplicability: {
      status: "conditional",
      reason: "The listed rate applies to input contexts <= 272K; per-request context usage is not recorded.",
    },
  },

  // Anthropic (verified 2026-12-19)
  {
    id: "anthropic/claude-opus-5-5",
    provider: "anthropic",
    name: "Claude Opus 5.5",
    apiModelId: "claude-opus-5-5",
    tier: "flagship",
    inputPricePerMillion: 4,
    outputPricePerMillion: 20,
    cachedInputPricePerMillion: 0.2,
    batchProcessing: {
      inputPricePerMillion: 2,
      outputPricePerMillion: 10,
      completionWindow: "24 hours",
      sourceUrl: "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
      pricingSourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
      verifiedAt: "2026-12-20",
      cachingInteraction:
        "Batch and prompt-caching discounts may stack on Anthropic, but combined calculations are not included in this estimate.",
      requirements: [
        "Assumes 100% of this workload's monthly tokens can run asynchronously via Anthropic's Message Batches API (24-hour expiration; max 100,000 requests or 256 MB per batch).",
        "Thinking tokens bill at output rates (at the batch output rate).",
        "Batch and prompt-caching discounts may stack on Anthropic, but combined calculations are not included in this estimate.",
      ],
    },
    supportsCaching: true,
    supportsBatch: true,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    verifiedAt: "2026-12-19",
    pricingNotes: "Standard rate; thinking tokens bill at output rates.",
  },
  {
    id: "anthropic/claude-sonnet-5-5",
    provider: "anthropic",
    name: "Claude Sonnet 5.5",
    apiModelId: "claude-sonnet-5-5",
    tier: "mid-tier",
    inputPricePerMillion: 2,
    outputPricePerMillion: 10,
    cachedInputPricePerMillion: 0.1,
    batchProcessing: {
      inputPricePerMillion: 1,
      outputPricePerMillion: 5,
      completionWindow: "24 hours",
      sourceUrl: "https://platform.claude.com/docs/en/build-with-claude/batch-processing",
      pricingSourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
      verifiedAt: "2026-12-20",
      cachingInteraction:
        "Batch and prompt-caching discounts may stack on Anthropic, but combined calculations are not included in this estimate.",
      requirements: [
        "Assumes 100% of this workload's monthly tokens can run asynchronously via Anthropic's Message Batches API (24-hour expiration; max 100,000 requests or 256 MB per batch).",
        "Batch and prompt-caching discounts may stack on Anthropic, but combined calculations are not included in this estimate.",
      ],
    },
    supportsCaching: true,
    supportsBatch: true,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    verifiedAt: "2026-12-19",
  },
  {
    id: "anthropic/claude-haiku-5-5",
    provider: "anthropic",
    name: "Claude Haiku 5.5",
    apiModelId: "claude-haiku-5-5",
    tier: "small",
    inputPricePerMillion: 0.1,
    outputPricePerMillion: 0.5,
    cachedInputPricePerMillion: 0.01,
    supportsCaching: true,
    supportsBatch: true,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://platform.claude.com/docs/en/about-claude/pricing",
    verifiedAt: "2026-12-19",
    pricingNotes: "Prompts <= 100K tokens ($0.50 / $2.50 above 100K).",
    pricingApplicability: {
      status: "conditional",
      reason: "Prompt pricing changes above 100K tokens; per-request prompt size is not recorded.",
    },
  },

  // Google Gemini (verified 2026-12-19, standard paid tier)
  {
    id: "google_gemini/gemini-3.1-pro",
    provider: "google_gemini",
    name: "Gemini 3.1 Pro",
    apiModelId: "gemini-3.1-pro",
    tier: "flagship",
    inputPricePerMillion: 2,
    outputPricePerMillion: 12,
    cachedInputPricePerMillion: null,
    supportsCaching: true,
    supportsBatch: true,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    verifiedAt: "2026-12-19",
    pricingNotes: "Paid tier <= 200K input tokens ($4.00 / $18.00 above 200K).",
    pricingApplicability: {
      status: "conditional",
      reason: "Pricing changes above 200K input tokens; per-request context usage is not recorded.",
    },
  },
  {
    id: "google_gemini/gemini-3.8-flash",
    provider: "google_gemini",
    name: "Gemini 3.8 Flash",
    apiModelId: "gemini-3.8-flash",
    tier: "mid-tier",
    inputPricePerMillion: 0.75,
    outputPricePerMillion: 3.75,
    cachedInputPricePerMillion: null,
    supportsCaching: true,
    supportsBatch: true,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    verifiedAt: "2026-12-19",
    pricingNotes: "Introductory rate through 2026-12-31 ($1.50 / $7.50 starting 2027-01-01).",
    pricingApplicability: {
      status: "conditional",
      reason: "The catalog rate is time-limited, and this comparison has no effective-date price schedule.",
    },
  },
  {
    id: "google_gemini/gemini-2.5-flash-lite",
    provider: "google_gemini",
    name: "Gemini 2.5 Flash-Lite",
    apiModelId: "gemini-2.5-flash-lite",
    tier: "small",
    inputPricePerMillion: 0.1,
    outputPricePerMillion: 0.4,
    cachedInputPricePerMillion: null,
    batchProcessing: {
      inputPricePerMillion: 0.05,
      outputPricePerMillion: 0.2,
      completionWindow: "24 hours",
      sourceUrl: "https://aistudio.google.com/docs/batch-api",
      pricingSourceUrl: "https://aistudio.google.com/docs/pricing",
      verifiedAt: "2026-12-20",
      cachingInteraction:
        "Cached-content requests use standard context-caching rates and do not receive the batch discount.",
      requirements: [
        "Assumes 100% of this workload's monthly tokens can run asynchronously via Google's Gemini Batch API (24-hour turnaround target; inline < 20 MB or .jsonl file <= 2 GB).",
        "Account-access limitation: access to gemini-2.5-flash-lite may be restricted to projects with prior usage history on the model.",
        "Cached-content requests use standard context-caching rates and do not receive the batch discount.",
      ],
    },
    supportsCaching: true,
    supportsBatch: true,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://ai.google.dev/gemini-api/docs/pricing",
    verifiedAt: "2026-12-19",
    pricingNotes: "Paid tier text/image/video input rate.",
  },

  // Mistral (verified 2026-12-19)
  {
    id: "mistral/mistral-large-4",
    provider: "mistral",
    name: "Mistral Large 4",
    apiModelId: "mistral-large-4",
    tier: "flagship",
    inputPricePerMillion: 0.7,
    outputPricePerMillion: 2.1,
    cachedInputPricePerMillion: 0.07,
    supportsCaching: true,
    supportsBatch: true,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://mistral.ai/pricing",
    verifiedAt: "2026-12-19",
    pricingApplicability: {
      status: "conditional",
      reason: "EU-specific routing changes the listed rate; workload endpoint region is not recorded.",
    },
  },
  {
    id: "mistral/mistral-small-4",
    provider: "mistral",
    name: "Mistral Small 4",
    apiModelId: "mistral-small-4",
    tier: "mid-tier",
    inputPricePerMillion: 0.15,
    outputPricePerMillion: 0.6,
    cachedInputPricePerMillion: null,
    supportsCaching: false,
    supportsBatch: true,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://mistral.ai/pricing",
    verifiedAt: "2026-12-19",
    pricingApplicability: {
      status: "conditional",
      reason: "EU-specific routing changes the listed rate; workload endpoint region is not recorded.",
    },
  },
  {
    id: "mistral/ministral-3-3b",
    provider: "mistral",
    name: "Ministral 3 (3B)",
    apiModelId: "ministral-3-3b",
    tier: "small",
    inputPricePerMillion: 0.1,
    outputPricePerMillion: 0.1,
    cachedInputPricePerMillion: null,
    supportsCaching: false,
    supportsBatch: true,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://mistral.ai/pricing",
    verifiedAt: "2026-12-19",
    pricingApplicability: {
      status: "conditional",
      reason: "EU-specific routing changes the listed rate; workload endpoint region is not recorded.",
    },
  },

  // DeepSeek (verified 2026-12-19; 2 active V4 models; Peak standard rates used as baseline)
  {
    id: "deepseek/deepseek-v4-pro",
    provider: "deepseek",
    name: "DeepSeek V4 Pro",
    apiModelId: "deepseek-v4-pro",
    tier: "flagship",
    inputPricePerMillion: 1.32,
    outputPricePerMillion: 3.96,
    cachedInputPricePerMillion: 0.044,
    supportsCaching: true,
    supportsBatch: false,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    verifiedAt: "2026-12-19",
    pricingNotes: "Peak standard rate (Off-Peak is 50% lower: $0.66 / $1.98).",
    pricingApplicability: {
      status: "conditional",
      reason: "Peak and off-peak rates differ; monthly request timing is not recorded.",
    },
  },
  {
    id: "deepseek/deepseek-flash",
    provider: "deepseek",
    name: "DeepSeek Flash",
    apiModelId: "deepseek-flash",
    tier: "small",
    inputPricePerMillion: 0.3,
    outputPricePerMillion: 1.2,
    cachedInputPricePerMillion: 0.006,
    supportsCaching: true,
    supportsBatch: false,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://api-docs.deepseek.com/quick_start/pricing",
    verifiedAt: "2026-12-19",
    pricingNotes: "Peak standard rate (Off-Peak is 50% lower: $0.15 / $0.60).",
    pricingApplicability: {
      status: "conditional",
      reason: "Peak and off-peak rates differ; monthly request timing is not recorded.",
    },
  },

  // Groq Hosted Open-Weight (verified 2026-12-19; self-serve production text models)
  {
    id: "groq/gpt-oss-120b",
    provider: "groq",
    name: "OpenAI GPT-OSS 120B",
    apiModelId: "openai/gpt-oss-120b",
    tier: "mid-tier",
    inputPricePerMillion: 0.33,
    outputPricePerMillion: 0.71,
    cachedInputPricePerMillion: 0.165,
    promptCaching: {
      cacheWritePricing: "no_additional_charge",
      sourceUrl: "https://console.groq.com/docs/prompt-caching",
      verifiedAt: "2026-12-20",
      requirements: [
        "Only provider-reported successful cached-read tokens are eligible for this estimate.",
        "Cache hits require an exact prompt prefix match and are not guaranteed.",
      ],
    },
    batchProcessing: {
      inputPricePerMillion: 0.165,
      outputPricePerMillion: 0.355,
      completionWindow: "24 hours to 7 days",
      sourceUrl: "https://console.groq.com/docs/batch",
      pricingSourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-120b",
      verifiedAt: "2026-12-20",
      cachingInteraction:
        "Batch processing does not stack with prompt caching on Groq.",
      requirements: [
        "Assumes 100% of this workload's monthly tokens can run asynchronously via Groq's Batch API (API model ID: openai/gpt-oss-120b; 24-hour to 7-day completion window; max 50,000 lines or 200 MB per .jsonl file).",
        "Account-plan limitation: Groq Batch API access requires the pay-as-you-go Developer plan (not available on the Free tier).",
        "Batch processing does not stack with prompt caching on Groq.",
      ],
    },
    supportsCaching: true,
    supportsBatch: true,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://groq.com/pricing",
    verifiedAt: "2026-12-19",
    pricingNotes: "Self-serve production open-weight model on Groq LPU.",
  },
  {
    id: "groq/gpt-oss-20b",
    provider: "groq",
    name: "OpenAI GPT-OSS 20B",
    apiModelId: "openai/gpt-oss-20b",
    tier: "small",
    inputPricePerMillion: 0.17,
    outputPricePerMillion: 0.36,
    cachedInputPricePerMillion: 0.085,
    promptCaching: {
      cacheWritePricing: "no_additional_charge",
      sourceUrl: "https://console.groq.com/docs/prompt-caching",
      verifiedAt: "2026-12-20",
      requirements: [
        "Only provider-reported successful cached-read tokens are eligible for this estimate.",
        "Cache hits require an exact prompt prefix match and are not guaranteed.",
      ],
    },
    batchProcessing: {
      inputPricePerMillion: 0.085,
      outputPricePerMillion: 0.18,
      completionWindow: "24 hours to 7 days",
      sourceUrl: "https://console.groq.com/docs/batch",
      pricingSourceUrl: "https://console.groq.com/docs/model/openai/gpt-oss-20b",
      verifiedAt: "2026-12-20",
      cachingInteraction:
        "Batch processing does not stack with prompt caching on Groq.",
      requirements: [
        "Assumes 100% of this workload's monthly tokens can run asynchronously via Groq's Batch API (API model ID: openai/gpt-oss-20b; 24-hour to 7-day completion window; max 50,000 lines or 200 MB per .jsonl file).",
        "Account-plan limitation: Groq Batch API access requires the pay-as-you-go Developer plan (not available on the Free tier).",
        "Batch processing does not stack with prompt caching on Groq.",
      ],
    },
    supportsCaching: true,
    supportsBatch: true,
    currency: "USD",
    unit: "per_1m_tokens",
    sourceUrl: "https://groq.com/pricing",
    verifiedAt: "2026-12-19",
    pricingNotes: "Self-serve production open-weight model on Groq LPU.",
  },
];

const PROVIDER_MAP = new Map<ProviderId, ProviderDefinition>(
  PROVIDERS.map((provider) => [provider.id, provider]),
);

const MODEL_MAP = new Map<string, ModelPricing>(
  MODEL_CATALOG.map((model) => [model.id, model]),
);

export function getProviderById(
  providerId: ProviderId,
): ProviderDefinition | undefined {
  return PROVIDER_MAP.get(providerId);
}

export function getModelsByProvider(
  providerId: ProviderId,
): readonly ModelPricing[] {
  return MODEL_CATALOG.filter((model) => model.provider === providerId);
}

export function getModelById(modelId: string): ModelPricing | undefined {
  return MODEL_MAP.get(modelId);
}

export function getTierLabel(tier: ModelTier): string {
  return MODEL_TIERS.find((item) => item.id === tier)?.label ?? tier;
}
