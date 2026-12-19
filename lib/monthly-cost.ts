export type MonthlyCostInput = {
  inputTokens: number;
  outputTokens: number;
  inputPricePerMillion: number;
  outputPricePerMillion: number;
};

export type MonthlyCostFormValues = {
  inputTokens: string;
  outputTokens: string;
  inputPricePerMillion: string;
  outputPricePerMillion: string;
};

export type MonthlyCostBreakdown = {
  inputCost: number;
  outputCost: number;
  totalCost: number;
};

type DecimalValue = {
  coeff: bigint;
  exp: number;
};

const TOKENS_PER_MILLION_EXPONENT = 6;
const STRICT_NON_NEGATIVE_NUMBER_PATTERN =
  /^\+?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;
const NUMBER_STRING_PATTERN = /^(\d+)(?:\.(\d+))?(?:[eE]([+-]?\d+))?$/;

const BIGINT_ZERO = BigInt(0);
const BIGINT_TEN = BigInt(10);

function normalizeZero(value: number): number {
  return value === 0 ? 0 : value;
}

function toDecimal(value: number): DecimalValue {
  const normalized = normalizeZero(value);
  if (normalized === 0) {
    return { coeff: BIGINT_ZERO, exp: 0 };
  }

  const match = NUMBER_STRING_PATTERN.exec(normalized.toString());
  if (!match) {
    throw new RangeError("Value must be a finite, non-negative decimal number.");
  }

  const integerPart = match[1];
  const fractionPart = match[2] ?? "";
  const exponentPart = match[3] ? Number.parseInt(match[3], 10) : 0;

  return {
    coeff: BigInt(`${integerPart}${fractionPart}`),
    exp: exponentPart - fractionPart.length,
  };
}

function addDecimals(left: DecimalValue, right: DecimalValue): DecimalValue {
  if (left.coeff === BIGINT_ZERO) {
    return right;
  }
  if (right.coeff === BIGINT_ZERO) {
    return left;
  }

  const minExp = Math.min(left.exp, right.exp);
  const leftScaled =
    left.coeff * BIGINT_TEN ** BigInt(left.exp - minExp);
  const rightScaled =
    right.coeff * BIGINT_TEN ** BigInt(right.exp - minExp);

  return {
    coeff: leftScaled + rightScaled,
    exp: minExp,
  };
}

function decimalToNumber({ coeff, exp }: DecimalValue): number {
  if (coeff === BIGINT_ZERO) {
    return 0;
  }

  return normalizeZero(Number(`${coeff.toString()}e${exp}`));
}

function calculateLineCostDecimal(
  tokens: number,
  pricePerMillion: number,
): DecimalValue {
  if (tokens === 0 || pricePerMillion === 0) {
    return { coeff: BIGINT_ZERO, exp: 0 };
  }

  const priceDecimal = toDecimal(pricePerMillion);
  return {
    coeff: BigInt(tokens) * priceDecimal.coeff,
    exp: priceDecimal.exp - TOKENS_PER_MILLION_EXPONENT,
  };
}

function parseNonNegativeNumberString(raw: unknown, label: string): number {
  if (typeof raw !== "string") {
    throw new RangeError(`${label} is required.`);
  }

  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    throw new RangeError(`${label} is required.`);
  }

  if (!STRICT_NON_NEGATIVE_NUMBER_PATTERN.test(trimmed)) {
    throw new RangeError(
      `${label} must be a valid, non-negative number.`,
    );
  }

  const parsed = Number(trimmed);
  if (!Number.isFinite(parsed) || parsed < 0) {
    throw new RangeError(
      `${label} must be a finite, non-negative number.`,
    );
  }

  return normalizeZero(parsed);
}

export function parseMonthlyCostInput(
  values: MonthlyCostFormValues,
): MonthlyCostInput {
  if (!values || typeof values !== "object") {
    throw new RangeError("All four workload inputs are required.");
  }

  const inputTokens = parseNonNegativeNumberString(
    values.inputTokens,
    "Input tokens",
  );
  const outputTokens = parseNonNegativeNumberString(
    values.outputTokens,
    "Output tokens",
  );
  const inputPricePerMillion = parseNonNegativeNumberString(
    values.inputPricePerMillion,
    "Input price",
  );
  const outputPricePerMillion = parseNonNegativeNumberString(
    values.outputPricePerMillion,
    "Output price",
  );

  if (
    !Number.isSafeInteger(inputTokens) ||
    !Number.isSafeInteger(outputTokens)
  ) {
    throw new RangeError(
      "Token counts must be whole, non-negative safe integers.",
    );
  }

  return {
    inputTokens,
    outputTokens,
    inputPricePerMillion,
    outputPricePerMillion,
  };
}

export function calculateMonthlyCost(
  input: MonthlyCostInput,
): MonthlyCostBreakdown {
  if (!input || typeof input !== "object") {
    throw new RangeError("Monthly cost input must be an object.");
  }

  const {
    inputTokens,
    outputTokens,
    inputPricePerMillion,
    outputPricePerMillion,
  } = input;

  const tokenCounts = [inputTokens, outputTokens];
  const prices = [inputPricePerMillion, outputPricePerMillion];

  if (
    tokenCounts.some((count) => !Number.isSafeInteger(count) || count < 0) ||
    prices.some((price) => !Number.isFinite(price) || price < 0)
  ) {
    throw new RangeError(
      "Token counts and prices must be finite, non-negative values.",
    );
  }

  const normalizedInputTokens = normalizeZero(inputTokens);
  const normalizedOutputTokens = normalizeZero(outputTokens);
  const normalizedInputPrice = normalizeZero(inputPricePerMillion);
  const normalizedOutputPrice = normalizeZero(outputPricePerMillion);

  const inputCostDecimal = calculateLineCostDecimal(
    normalizedInputTokens,
    normalizedInputPrice,
  );
  const outputCostDecimal = calculateLineCostDecimal(
    normalizedOutputTokens,
    normalizedOutputPrice,
  );
  const totalCostDecimal = addDecimals(inputCostDecimal, outputCostDecimal);

  const inputCost = decimalToNumber(inputCostDecimal);
  const outputCost = decimalToNumber(outputCostDecimal);
  const totalCost = decimalToNumber(totalCostDecimal);

  if (![inputCost, outputCost, totalCost].every(Number.isFinite)) {
    throw new RangeError("Calculated costs must remain finite values.");
  }

  return {
    inputCost,
    outputCost,
    totalCost,
  };
}

export function sumMonthlyCostBreakdowns(
  breakdowns: readonly MonthlyCostBreakdown[],
): MonthlyCostBreakdown {
  let inputSum: DecimalValue = { coeff: BIGINT_ZERO, exp: 0 };
  let outputSum: DecimalValue = { coeff: BIGINT_ZERO, exp: 0 };

  for (const item of breakdowns) {
    if (
      !item ||
      typeof item !== "object" ||
      ![item.inputCost, item.outputCost, item.totalCost].every(
        (val) => Number.isFinite(val) && val >= 0,
      )
    ) {
      throw new RangeError(
        "Cost breakdowns must contain finite, non-negative values.",
      );
    }

    inputSum = addDecimals(inputSum, toDecimal(item.inputCost));
    outputSum = addDecimals(outputSum, toDecimal(item.outputCost));
  }

  const totalSum = addDecimals(inputSum, outputSum);
  const inputCost = decimalToNumber(inputSum);
  const outputCost = decimalToNumber(outputSum);
  const totalCost = decimalToNumber(totalSum);

  if (![inputCost, outputCost, totalCost].every(Number.isFinite)) {
    throw new RangeError("Aggregated costs must remain finite values.");
  }

  return {
    inputCost,
    outputCost,
    totalCost,
  };
}