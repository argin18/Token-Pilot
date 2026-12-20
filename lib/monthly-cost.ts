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

export type ExactMoney = {
  coefficient: string;
  scale: number;
  currency: "USD";
};

export type ExactRatio = {
  numerator: string;
  denominator: string;
  unit: "percent";
};

export type ExactMonthlyCostBreakdown = {
  inputCost: ExactMoney;
  outputCost: ExactMoney;
  totalCost: ExactMoney;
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
const MAX_EXACT_MONEY_DIGITS = 1000;
const MAX_EXACT_MONEY_SCALE = 1000;
const MAX_EXACT_FRACTION_SCALE = MAX_EXACT_MONEY_SCALE;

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

function decimalToExactMoney(value: DecimalValue): ExactMoney {
  if (value.coeff === BIGINT_ZERO) {
    return { coefficient: "0", scale: 0, currency: "USD" };
  }

  if (value.exp >= 0) {
    return {
      coefficient: (value.coeff * BIGINT_TEN ** BigInt(value.exp)).toString(),
      scale: 0,
      currency: "USD",
    };
  }

  let coefficient = value.coeff;
  let scale = -value.exp;
  while (scale > 0 && coefficient % BIGINT_TEN === BIGINT_ZERO) {
    coefficient /= BIGINT_TEN;
    scale -= 1;
  }

  return {
    coefficient: coefficient.toString(),
    scale,
    currency: "USD",
  };
}

function exactMoneyToDecimal(value: ExactMoney): DecimalValue {
  if (
    !value ||
    value.currency !== "USD" ||
    typeof value.coefficient !== "string" ||
    !/^\d+$/.test(value.coefficient) ||
    value.coefficient.length > MAX_EXACT_MONEY_DIGITS ||
    !Number.isSafeInteger(value.scale) ||
    value.scale < 0 ||
    value.scale > MAX_EXACT_MONEY_SCALE
  ) {
    throw new RangeError("Exact money must be a non-negative USD decimal.");
  }

  return {
    coeff: BigInt(value.coefficient),
    exp: -value.scale,
  };
}

function alignDecimals(
  left: DecimalValue,
  right: DecimalValue,
): { left: bigint; right: bigint; exp: number } {
  const exp = Math.min(left.exp, right.exp);
  return {
    left: left.coeff * BIGINT_TEN ** BigInt(left.exp - exp),
    right: right.coeff * BIGINT_TEN ** BigInt(right.exp - exp),
    exp,
  };
}

function compareDecimals(left: DecimalValue, right: DecimalValue): -1 | 0 | 1 {
  const aligned = alignDecimals(left, right);
  if (aligned.left < aligned.right) {
    return -1;
  }
  if (aligned.left > aligned.right) {
    return 1;
  }
  return 0;
}

function subtractDecimals(left: DecimalValue, right: DecimalValue): DecimalValue {
  const aligned = alignDecimals(left, right);
  if (aligned.left < aligned.right) {
    throw new RangeError("Exact money subtraction cannot produce a negative value.");
  }

  return {
    coeff: aligned.left - aligned.right,
    exp: aligned.exp,
  };
}

function greatestCommonDivisor(left: bigint, right: bigint): bigint {
  let dividend = left;
  let divisor = right;
  while (divisor !== BIGINT_ZERO) {
    const remainder = dividend % divisor;
    dividend = divisor;
    divisor = remainder;
  }
  return dividend;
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

export function calculateMonthlyCostExact(
  input: MonthlyCostInput,
): ExactMonthlyCostBreakdown {
  if (!input || typeof input !== "object") {
    throw new RangeError("Monthly cost input must be an object.");
  }

  const {
    inputTokens,
    outputTokens,
    inputPricePerMillion,
    outputPricePerMillion,
  } = input;

  if (
    [inputTokens, outputTokens].some(
      (count) => !Number.isSafeInteger(count) || count < 0,
    ) ||
    [inputPricePerMillion, outputPricePerMillion].some(
      (price) => !Number.isFinite(price) || price < 0,
    )
  ) {
    throw new RangeError(
      "Token counts and prices must be finite, non-negative values.",
    );
  }

  const inputCost = calculateLineCostDecimal(
    normalizeZero(inputTokens),
    normalizeZero(inputPricePerMillion),
  );
  const outputCost = calculateLineCostDecimal(
    normalizeZero(outputTokens),
    normalizeZero(outputPricePerMillion),
  );

  return {
    inputCost: decimalToExactMoney(inputCost),
    outputCost: decimalToExactMoney(outputCost),
    totalCost: decimalToExactMoney(addDecimals(inputCost, outputCost)),
  };
}

export function compareExactMoney(left: ExactMoney, right: ExactMoney): -1 | 0 | 1 {
  if (left.currency !== right.currency) {
    throw new RangeError("Exact money values must use the same currency.");
  }

  return compareDecimals(exactMoneyToDecimal(left), exactMoneyToDecimal(right));
}

export function subtractExactMoney(
  minuend: ExactMoney,
  subtrahend: ExactMoney,
): ExactMoney {
  if (minuend.currency !== subtrahend.currency) {
    throw new RangeError("Exact money values must use the same currency.");
  }

  return decimalToExactMoney(
    subtractDecimals(
      exactMoneyToDecimal(minuend),
      exactMoneyToDecimal(subtrahend),
    ),
  );
}

export function sumExactMoney(values: readonly ExactMoney[]): ExactMoney {
  let total: DecimalValue = { coeff: BIGINT_ZERO, exp: 0 };

  for (const value of values) {
    total = addDecimals(total, exactMoneyToDecimal(value));
  }

  return decimalToExactMoney(total);
}

export function multiplyExactMoneyByFraction(
  value: ExactMoney,
  numerator: bigint,
  denominator: bigint,
): ExactMoney {
  if (
    typeof numerator !== "bigint" ||
    typeof denominator !== "bigint" ||
    numerator < BIGINT_ZERO ||
    denominator <= BIGINT_ZERO
  ) {
    throw new RangeError(
      "Exact money fractions require a non-negative numerator and positive denominator.",
    );
  }

  const decimal = exactMoneyToDecimal(value);
  if (decimal.coeff === BIGINT_ZERO || numerator === BIGINT_ZERO) {
    return { coefficient: "0", scale: 0, currency: "USD" };
  }

  const fractionDivisor = greatestCommonDivisor(numerator, denominator);
  const reducedNumerator = numerator / fractionDivisor;
  let reducedDenominator = denominator / fractionDivisor;

  const coefficientDivisor = greatestCommonDivisor(
    decimal.coeff,
    reducedDenominator,
  );
  const coefficient = decimal.coeff / coefficientDivisor;
  reducedDenominator /= coefficientDivisor;

  let twos = 0;
  let fives = 0;
  while (reducedDenominator % BigInt(2) === BIGINT_ZERO) {
    reducedDenominator /= BigInt(2);
    twos += 1;
    if (twos > MAX_EXACT_FRACTION_SCALE) {
      throw new RangeError(
        "Exact money fraction scale exceeds the supported limit.",
      );
    }
  }
  while (reducedDenominator % BigInt(5) === BIGINT_ZERO) {
    reducedDenominator /= BigInt(5);
    fives += 1;
    if (fives > MAX_EXACT_FRACTION_SCALE) {
      throw new RangeError(
        "Exact money fraction scale exceeds the supported limit.",
      );
    }
  }
  if (reducedDenominator !== BigInt(1)) {
    throw new RangeError(
      "Exact money fraction must produce a terminating decimal; rounding is not supported.",
    );
  }

  const additionalScale = Math.max(twos, fives);
  const factor =
    BigInt(2) ** BigInt(additionalScale - twos) *
    BigInt(5) ** BigInt(additionalScale - fives);
  const result = decimalToExactMoney({
    coeff: coefficient * reducedNumerator * factor,
    exp: decimal.exp - additionalScale,
  });

  // Retain the same bounds enforced for caller-supplied ExactMoney values.
  exactMoneyToDecimal(result);
  return result;
}

export function calculateSavingsPercent(
  savings: ExactMoney,
  baseline: ExactMoney,
): ExactRatio | null {
  if (savings.currency !== baseline.currency) {
    throw new RangeError("Exact money values must use the same currency.");
  }

  const savingsDecimal = exactMoneyToDecimal(savings);
  const baselineDecimal = exactMoneyToDecimal(baseline);
  if (compareDecimals(savingsDecimal, baselineDecimal) > 0) {
    throw new RangeError("Savings cannot exceed the baseline cost.");
  }
  if (baselineDecimal.coeff === BIGINT_ZERO) {
    return null;
  }

  const aligned = alignDecimals(savingsDecimal, baselineDecimal);
  const numerator = aligned.left * BigInt(100);
  const divisor = greatestCommonDivisor(numerator, aligned.right);

  return {
    numerator: (numerator / divisor).toString(),
    denominator: (aligned.right / divisor).toString(),
    unit: "percent",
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
