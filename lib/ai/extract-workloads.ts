import "server-only";

import {
  INTAKE_MAX_ASSUMPTIONS_PER_DRAFT,
  INTAKE_MAX_ISSUES_PER_DRAFT,
  INTAKE_MAX_MODEL_NAME_LENGTH,
  INTAKE_MAX_NOTE_LENGTH,
  INTAKE_MAX_SUMMARY_ISSUES,
  INTAKE_MAX_WORKLOADS,
  INTAKE_PROVIDER_IDS,
  INTAKE_TASK_TYPE_IDS,
  INTAKE_TOKEN_BASIS_IDS,
  aiRawExtractionSchema,
  getCatalogPromptReference,
  intakeRequestSchema,
  validateExtractedDrafts,
  type IntakeExtractionResult,
} from "../validation/intake.ts";

const DEFAULT_GROQ_CHAT_COMPLETIONS_URL =
  "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_TIMEOUT_MS = 20_000;
export const GROQ_INTAKE_MAX_COMPLETION_TOKENS = 2400;

export type GroqUsage = {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
};

export type ExtractWorkloadsSuccess = {
  extraction: IntakeExtractionResult;
  model: string;
  usage: GroqUsage | null;
};

export type GroqIntakeConfig = {
  apiKey: string;
  model: string;
};

export type ExtractWorkloadsWithGroqOptions = {
  apiKey?: string;
  model?: string;
  endpointUrl?: string;
  timeoutMs?: number;
  fetcher?: typeof fetch;
};

export class IntakeServiceError extends Error {
  readonly statusCode: 400 | 429 | 502 | 503;
  readonly code: string;

  constructor(
    statusCode: 400 | 429 | 502 | 503,
    code: string,
    message: string,
  ) {
    super(message);
    this.name = "IntakeServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

export const INTAKE_JSON_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["workloads", "summaryIssues"],
  properties: {
    workloads: {
      type: "array",
      maxItems: INTAKE_MAX_WORKLOADS,
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "provider",
          "modelId",
          "mentionedModel",
          "taskType",
          "monthlyInputTokens",
          "monthlyOutputTokens",
          "monthlyRequests",
          "tokenBasis",
          "issues",
          "assumptions",
        ],
        properties: {
          provider: {
            type: ["string", "null"],
            enum: [...INTAKE_PROVIDER_IDS, null],
          },
          modelId: {
            type: ["string", "null"],
            maxLength: INTAKE_MAX_MODEL_NAME_LENGTH,
          },
          mentionedModel: {
            type: ["string", "null"],
            maxLength: INTAKE_MAX_MODEL_NAME_LENGTH,
          },
          taskType: {
            type: ["string", "null"],
            enum: [...INTAKE_TASK_TYPE_IDS, null],
          },
          monthlyInputTokens: {
            type: ["integer", "null"],
            minimum: 0,
            maximum: Number.MAX_SAFE_INTEGER,
          },
          monthlyOutputTokens: {
            type: ["integer", "null"],
            minimum: 0,
            maximum: Number.MAX_SAFE_INTEGER,
          },
          monthlyRequests: {
            type: ["integer", "null"],
            minimum: 0,
            maximum: Number.MAX_SAFE_INTEGER,
          },
          tokenBasis: {
            type: "string",
            enum: INTAKE_TOKEN_BASIS_IDS,
          },
          issues: {
            type: "array",
            maxItems: INTAKE_MAX_ISSUES_PER_DRAFT,
            items: { type: "string", maxLength: INTAKE_MAX_NOTE_LENGTH },
          },
          assumptions: {
            type: "array",
            maxItems: INTAKE_MAX_ASSUMPTIONS_PER_DRAFT,
            items: { type: "string", maxLength: INTAKE_MAX_NOTE_LENGTH },
          },
        },
      },
    },
    summaryIssues: {
      type: "array",
      maxItems: INTAKE_MAX_SUMMARY_ISSUES,
      items: { type: "string", maxLength: INTAKE_MAX_NOTE_LENGTH },
    },
  },
} as const;

export function requireGroqIntakeConfig(
  env: Record<string, string | undefined> = process.env,
): GroqIntakeConfig {
  const apiKey = env.GROQ_API_KEY?.trim() ?? "";
  if (apiKey.length === 0) {
    throw new IntakeServiceError(
      503,
      "missing_api_key",
      "Groq API key is not configured on the server.",
    );
  }

  const model = env.GROQ_INTAKE_MODEL?.trim() ?? "";
  if (model.length === 0) {
    throw new IntakeServiceError(
      503,
      "missing_intake_model",
      "GROQ_INTAKE_MODEL is not configured on the server.",
    );
  }

  return { apiKey, model };
}

export function buildIntakeSystemPrompt(): string {
  return [
    "You are a strict workload extraction parser for TokenPilot.",
    "Convert the user's plain-English LLM workload description into structured workload entries.",
    "",
    "STRICT RULES:",
    "1. NEVER calculate costs, estimate prices, invent pricing, or recommend optimization savings.",
    "2. NEVER invent model IDs. Only set modelId to one of the exact active verified catalog IDs listed below when unambiguous.",
    "3. Always preserve the raw model name mentioned by the user in mentionedModel (for example: 'GPT-4o', 'Claude 3.5 Sonnet'). If the mentioned model is not in the active verified catalog or is ambiguous, set modelId to null and explain why in issues.",
    "4. Set provider to the matching provider ID when unambiguous (even if the specific model is uncataloged), otherwise null.",
    "5. NEVER guess missing input/output token splits. If only a combined total is given, set tokenBasis='combined_total', monthlyInputTokens=null, monthlyOutputTokens=null, and record an issue.",
    "6. If tokens are described per request rather than as monthly totals, do NOT multiply by request volume; set tokenBasis='per_request', monthlyInputTokens=null, monthlyOutputTokens=null, and record an issue asking the user to confirm monthly totals.",
    "7. NEVER estimate, invent, round, convert, or infer token counts or request volumes. Copy numeric values only when the user explicitly provides them. If units, time period, or input/output attribution are ambiguous, leave the affected values null and record a clarification issue.",
    "8. If monthly input and output token totals are explicitly provided, set tokenBasis='monthly_total'. If token counts are omitted, set tokenBasis='unspecified' and leave missing counts as null.",
    "9. Every extracted value requires user confirmation before it can be used.",
    "10. Support extracting multiple workload entries if the description mentions multiple models, providers, or distinct tasks.",
    "11. Never invent omitted request volumes; set monthlyRequests=null when not stated.",
    "",
    getCatalogPromptReference(),
  ].join("\n");
}

function parseGroqUsage(rawUsage: unknown): GroqUsage | null {
  if (!rawUsage || typeof rawUsage !== "object") {
    return null;
  }

  const record = rawUsage as Record<string, unknown>;
  const promptTokens = record.prompt_tokens;
  const completionTokens = record.completion_tokens;
  const totalTokens = record.total_tokens;

  if (
    typeof promptTokens === "number" &&
    Number.isSafeInteger(promptTokens) &&
    promptTokens >= 0 &&
    typeof completionTokens === "number" &&
    Number.isSafeInteger(completionTokens) &&
    completionTokens >= 0 &&
    typeof totalTokens === "number" &&
    Number.isSafeInteger(totalTokens) &&
    totalTokens >= 0
  ) {
    return { promptTokens, completionTokens, totalTokens };
  }

  return null;
}

export async function extractWorkloadsWithGroq(
  rawDescription: string,
  options: ExtractWorkloadsWithGroqOptions = {},
): Promise<ExtractWorkloadsSuccess> {
  const requestCheck = intakeRequestSchema.safeParse({
    description: rawDescription,
  });
  if (!requestCheck.success) {
    const firstIssue = requestCheck.error.issues[0];
    throw new IntakeServiceError(
      400,
      "invalid_description",
      firstIssue?.message ?? "Invalid workload description.",
    );
  }

  const envConfig =
    options.apiKey !== undefined && options.model !== undefined
      ? requireGroqIntakeConfig({
          GROQ_API_KEY: options.apiKey,
          GROQ_INTAKE_MODEL: options.model,
        })
      : requireGroqIntakeConfig({
          GROQ_API_KEY: options.apiKey ?? process.env.GROQ_API_KEY,
          GROQ_INTAKE_MODEL:
            options.model ?? process.env.GROQ_INTAKE_MODEL,
        });

  const fetcher = options.fetcher ?? fetch;
  const endpointUrl =
    options.endpointUrl ?? DEFAULT_GROQ_CHAT_COMPLETIONS_URL;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetcher(endpointUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${envConfig.apiKey}`,
      },
      body: JSON.stringify({
        model: envConfig.model,
        temperature: 0,
        max_completion_tokens: GROQ_INTAKE_MAX_COMPLETION_TOKENS,
        messages: [
          {
            role: "system",
            content: buildIntakeSystemPrompt(),
          },
          {
            role: "user",
            content: requestCheck.data.description,
          },
        ],
        response_format: {
          type: "json_schema",
          json_schema: {
            name: "workload_extraction",
            strict: true,
            schema: INTAKE_JSON_SCHEMA,
          },
        },
      }),
      signal: controller.signal,
    });
  } catch (error) {
    if (error instanceof Error && error.name === "AbortError") {
      throw new IntakeServiceError(
        502,
        "upstream_timeout",
        "AI extraction timed out. Please try again or use manual input.",
      );
    }

    throw new IntakeServiceError(
      502,
      "upstream_unavailable",
      "Unable to reach the AI extraction service. Please try again or use manual input.",
    );
  } finally {
    clearTimeout(timeoutId);
  }

  if (!response.ok) {
    if (response.status === 429) {
      throw new IntakeServiceError(
        429,
        "upstream_rate_limited",
        "AI extraction is temporarily unavailable because of an upstream rate limit or quota. Please wait a moment or use manual input.",
      );
    }

    if (response.status === 401 || response.status === 403) {
      throw new IntakeServiceError(
        502,
        "upstream_auth_error",
        "AI extraction service authentication failed. Verify server configuration.",
      );
    }

    throw new IntakeServiceError(
      502,
      "upstream_error",
      "AI extraction service returned an error. Please try again or use manual input.",
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new IntakeServiceError(
      502,
      "invalid_upstream_json",
      "AI extraction service returned malformed JSON.",
    );
  }

  const record =
    payload && typeof payload === "object"
      ? (payload as Record<string, unknown>)
      : null;
  const choices = Array.isArray(record?.choices) ? record.choices : [];
  const firstChoice =
    choices[0] && typeof choices[0] === "object"
      ? (choices[0] as Record<string, unknown>)
      : null;
  const message =
    firstChoice?.message && typeof firstChoice.message === "object"
      ? (firstChoice.message as Record<string, unknown>)
      : null;

  if (typeof message?.refusal === "string" && message.refusal.length > 0) {
    throw new IntakeServiceError(
      502,
      "upstream_refusal",
      "AI extraction could not process that description. Try rephrasing or use manual input.",
    );
  }

  const rawContent = message?.content;
  if (typeof rawContent !== "string" || rawContent.trim().length === 0) {
    throw new IntakeServiceError(
      502,
      "empty_ai_response",
      "AI extraction returned an empty response.",
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawContent);
  } catch {
    throw new IntakeServiceError(
      502,
      "invalid_ai_json",
      "AI extraction output was not valid JSON.",
    );
  }

  const rawSchemaCheck = aiRawExtractionSchema.safeParse(parsedJson);
  if (!rawSchemaCheck.success) {
    throw new IntakeServiceError(
      502,
      "invalid_ai_schema",
      "AI extraction output did not match the expected schema.",
    );
  }

  const extraction = validateExtractedDrafts(rawSchemaCheck.data);

  return {
    extraction,
    model: envConfig.model,
    usage: parseGroqUsage(record?.usage),
  };
}
