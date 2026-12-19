import {
  IntakeServiceError,
  extractWorkloadsWithOpenAI,
} from "../../../lib/ai/extract-workloads.ts";
import { intakeRequestSchema } from "../../../lib/validation/intake.ts";

const MAX_REQUEST_BODY_BYTES = 20_000;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 5;
const MAX_RATE_LIMIT_BUCKETS = 1_000;

type RateLimitBucket = {
  count: number;
  resetAt: number;
};

const rateLimitBuckets = new Map<string, RateLimitBucket>();

function response(
  body: Record<string, unknown>,
  status: number,
  headers?: HeadersInit,
) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Cache-Control": "no-store",
      "Content-Type": "application/json; charset=utf-8",
      ...headers,
    },
  });
}

function errorResponse(status: number, code: string, message: string) {
  return response({ error: { code, message } }, status);
}

function getClientKey(request: Request): string {
  const forwardedFor = request.headers.get("x-forwarded-for");
  const forwardedIp = forwardedFor?.split(",")[0]?.trim();
  const clientIp = forwardedIp || request.headers.get("x-real-ip")?.trim();

  return clientIp && clientIp.length > 0 ? clientIp.slice(0, 128) : "unknown";
}

function takeRateLimit(clientKey: string, now = Date.now()) {
  for (const [key, bucket] of rateLimitBuckets) {
    if (bucket.resetAt <= now) {
      rateLimitBuckets.delete(key);
    }
  }

  const existing = rateLimitBuckets.get(clientKey);
  if (existing && existing.resetAt > now) {
    if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
      };
    }

    existing.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  }

  if (rateLimitBuckets.size >= MAX_RATE_LIMIT_BUCKETS) {
    return { allowed: false, retryAfterSeconds: 1 };
  }

  rateLimitBuckets.set(clientKey, {
    count: 1,
    resetAt: now + RATE_LIMIT_WINDOW_MS,
  });
  return { allowed: true, retryAfterSeconds: 0 };
}

function hasOversizedContentLength(request: Request): boolean {
  const value = request.headers.get("content-length");
  if (value === null) {
    return false;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > MAX_REQUEST_BODY_BYTES;
}

async function readBodyWithinLimit(request: Request): Promise<string> {
  if (!request.body) {
    return "";
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) {
        break;
      }

      totalBytes += value.byteLength;
      if (totalBytes > MAX_REQUEST_BODY_BYTES) {
        await reader.cancel();
        throw new RangeError("Request body is too large.");
      }

      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  const bodyBytes = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    bodyBytes.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return new TextDecoder().decode(bodyBytes);
}

export async function POST(request: Request) {
  const rateLimit = takeRateLimit(getClientKey(request));
  if (!rateLimit.allowed) {
    return response(
      {
        error: {
          code: "rate_limited",
          message: "Too many intake requests. Please try again shortly.",
        },
      },
      429,
      { "Retry-After": String(rateLimit.retryAfterSeconds) },
    );
  }

  if (
    !request.headers
      .get("content-type")
      ?.toLowerCase()
      .includes("application/json")
  ) {
    return errorResponse(
      415,
      "unsupported_media_type",
      "Content-Type must be application/json.",
    );
  }

  if (hasOversizedContentLength(request)) {
    return errorResponse(
      413,
      "request_too_large",
      "Request body is too large.",
    );
  }

  let bodyText: string;
  try {
    bodyText = await readBodyWithinLimit(request);
  } catch (error) {
    if (error instanceof RangeError || hasOversizedContentLength(request)) {
      return errorResponse(
        413,
        "request_too_large",
        "Request body is too large.",
      );
    }

    return errorResponse(400, "invalid_request", "Request body could not be read.");
  }

  let body: unknown;
  try {
    body = JSON.parse(bodyText);
  } catch {
    return errorResponse(400, "invalid_request", "Request body must be valid JSON.");
  }

  const parsedRequest = intakeRequestSchema.strict().safeParse(body);
  if (!parsedRequest.success) {
    const firstIssue = parsedRequest.error.issues[0];
    return errorResponse(
      400,
      "invalid_request",
      firstIssue?.message ?? "Invalid intake request.",
    );
  }

  try {
    const result = await extractWorkloadsWithOpenAI(parsedRequest.data.description);
    return response({ extraction: result.extraction }, 200);
  } catch (error) {
    if (error instanceof IntakeServiceError) {
      return errorResponse(error.statusCode, error.code, error.message);
    }

    return errorResponse(
      500,
      "internal_error",
      "Unable to process the intake request. Please try again or use manual input.",
    );
  }
}
