import assert from "node:assert/strict";
import test from "node:test";

import {
  calculateMonthlyCost,
  parseMonthlyCostInput,
} from "../lib/monthly-cost.ts";

test("returns zero cost when token usage is zero", () => {
  const result = calculateMonthlyCost({
    inputTokens: 0,
    outputTokens: 0,
    inputPricePerMillion: 3,
    outputPricePerMillion: 15,
  });

  assert.deepEqual(result, {
    inputCost: 0,
    outputCost: 0,
    totalCost: 0,
  });
  assert.equal(Object.is(result.inputCost, 0), true);
  assert.equal(Object.is(result.outputCost, 0), true);
  assert.equal(Object.is(result.totalCost, 0), true);
});

test("normalizes negative zero inputs to positive zero outputs", () => {
  const result = calculateMonthlyCost({
    inputTokens: -0,
    outputTokens: -0,
    inputPricePerMillion: -0,
    outputPricePerMillion: -0,
  });

  assert.equal(Object.is(result.inputCost, 0), true);
  assert.equal(Object.is(result.outputCost, 0), true);
  assert.equal(Object.is(result.totalCost, 0), true);
});

test("calculates input-only token usage accurately", () => {
  const result = calculateMonthlyCost({
    inputTokens: 4_000_000,
    outputTokens: 0,
    inputPricePerMillion: 2.5,
    outputPricePerMillion: 10,
  });

  assert.deepEqual(result, {
    inputCost: 10,
    outputCost: 0,
    totalCost: 10,
  });
});

test("calculates output-only token usage accurately", () => {
  const result = calculateMonthlyCost({
    inputTokens: 0,
    outputTokens: 750_000,
    inputPricePerMillion: 2.5,
    outputPricePerMillion: 10,
  });

  assert.deepEqual(result, {
    inputCost: 0,
    outputCost: 7.5,
    totalCost: 7.5,
  });
});

test("calculates monthly input, output, and total cost for both token types", () => {
  const result = calculateMonthlyCost({
    inputTokens: 2_500_000,
    outputTokens: 500_000,
    inputPricePerMillion: 3,
    outputPricePerMillion: 15,
  });

  assert.deepEqual(result, {
    inputCost: 7.5,
    outputCost: 7.5,
    totalCost: 15,
  });
});

test("calculates decimal pricing without binary floating-point drift", () => {
  const tenthAndFifth = calculateMonthlyCost({
    inputTokens: 1_000_000,
    outputTokens: 1_000_000,
    inputPricePerMillion: 0.1,
    outputPricePerMillion: 0.2,
  });

  assert.deepEqual(tenthAndFifth, {
    inputCost: 0.1,
    outputCost: 0.2,
    totalCost: 0.3,
  });

  const threeMillionAtPointOne = calculateMonthlyCost({
    inputTokens: 3_000_000,
    outputTokens: 0,
    inputPricePerMillion: 0.1,
    outputPricePerMillion: 0,
  });

  assert.deepEqual(threeMillionAtPointOne, {
    inputCost: 0.3,
    outputCost: 0,
    totalCost: 0.3,
  });

  const subCentRates = calculateMonthlyCost({
    inputTokens: 1_250_000,
    outputTokens: 250_000,
    inputPricePerMillion: 0.075,
    outputPricePerMillion: 0.3,
  });

  assert.deepEqual(subCentRates, {
    inputCost: 0.09375,
    outputCost: 0.075,
    totalCost: 0.16875,
  });
});

test("calculates large monthly token volumes accurately", () => {
  const multiBillionVolume = calculateMonthlyCost({
    inputTokens: 50_000_000_000,
    outputTokens: 12_500_000_000,
    inputPricePerMillion: 0.15,
    outputPricePerMillion: 0.6,
  });

  assert.deepEqual(multiBillionVolume, {
    inputCost: 7500,
    outputCost: 7500,
    totalCost: 15000,
  });

  const highPrecisionLargeVolume = calculateMonthlyCost({
    inputTokens: 123_456_789_012,
    outputTokens: 98_765_432_100,
    inputPricePerMillion: 0.075,
    outputPricePerMillion: 0.3,
  });

  assert.deepEqual(highPrecisionLargeVolume, {
    inputCost: 9259.2591759,
    outputCost: 29629.62963,
    totalCost: 38888.8888059,
  });

  const maxSafeTokens = calculateMonthlyCost({
    inputTokens: Number.MAX_SAFE_INTEGER,
    outputTokens: 0,
    inputPricePerMillion: 1,
    outputPricePerMillion: 0,
  });

  assert.deepEqual(maxSafeTokens, {
    inputCost: 9007199254.740991,
    outputCost: 0,
    totalCost: 9007199254.740991,
  });
});

test("rejects negative token counts and negative prices", () => {
  const negativeCases = [
    {
      inputTokens: -1,
      outputTokens: 0,
      inputPricePerMillion: 3,
      outputPricePerMillion: 15,
    },
    {
      inputTokens: 0,
      outputTokens: -1,
      inputPricePerMillion: 3,
      outputPricePerMillion: 15,
    },
    {
      inputTokens: 1_000_000,
      outputTokens: 0,
      inputPricePerMillion: -0.01,
      outputPricePerMillion: 15,
    },
    {
      inputTokens: 0,
      outputTokens: 1_000_000,
      inputPricePerMillion: 3,
      outputPricePerMillion: -0.0001,
    },
  ];

  for (const invalidInput of negativeCases) {
    assert.throws(() => calculateMonthlyCost(invalidInput), RangeError);
  }
});

test("rejects fractional, non-finite, unsafe integer, and malformed numeric inputs", () => {
  const invalidCases = [
    {
      inputTokens: 1.5,
      outputTokens: 0,
      inputPricePerMillion: 3,
      outputPricePerMillion: 15,
    },
    {
      inputTokens: 0,
      outputTokens: 0.25,
      inputPricePerMillion: 3,
      outputPricePerMillion: 15,
    },
    {
      inputTokens: Number.NaN,
      outputTokens: 0,
      inputPricePerMillion: 3,
      outputPricePerMillion: 15,
    },
    {
      inputTokens: Number.POSITIVE_INFINITY,
      outputTokens: 0,
      inputPricePerMillion: 3,
      outputPricePerMillion: 15,
    },
    {
      inputTokens: Number.MAX_SAFE_INTEGER + 1,
      outputTokens: 0,
      inputPricePerMillion: 1,
      outputPricePerMillion: 0,
    },
    {
      inputTokens: 1_000_000,
      outputTokens: 0,
      inputPricePerMillion: Number.POSITIVE_INFINITY,
      outputPricePerMillion: 0,
    },
    {
      inputTokens: 1_000_000,
      outputTokens: 0,
      inputPricePerMillion: Number.NaN,
      outputPricePerMillion: 0,
    },
  ];

  for (const invalidInput of invalidCases) {
    assert.throws(() => calculateMonthlyCost(invalidInput), RangeError);
  }

  assert.throws(() => calculateMonthlyCost(null), RangeError);
  assert.throws(() => calculateMonthlyCost(undefined), RangeError);
});

test("rejects costs that overflow to infinity", () => {
  assert.throws(
    () =>
      calculateMonthlyCost({
        inputTokens: Number.MAX_SAFE_INTEGER,
        outputTokens: 0,
        inputPricePerMillion: 1e308,
        outputPricePerMillion: 0,
      }),
    RangeError,
  );
});

test("parses valid form inputs and rejects empty, negative, or invalid form values", () => {
  const validParsed = parseMonthlyCostInput({
    inputTokens: " 2000000 ",
    outputTokens: "500000",
    inputPricePerMillion: "0.15",
    outputPricePerMillion: ".6",
  });

  assert.deepEqual(validParsed, {
    inputTokens: 2_000_000,
    outputTokens: 500_000,
    inputPricePerMillion: 0.15,
    outputPricePerMillion: 0.6,
  });

  const invalidFormCases = [
    {
      inputTokens: "",
      outputTokens: "0",
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "   ",
      outputTokens: "0",
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "-10",
      outputTokens: "0",
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "-0",
      outputTokens: "0",
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "0",
      outputTokens: "0",
      inputPricePerMillion: "-0.5",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "1.5",
      outputTokens: "0",
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "0x10",
      outputTokens: "0",
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "abc",
      outputTokens: "0",
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "100",
      outputTokens: "0",
      inputPricePerMillion: "Infinity",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "100",
      outputTokens: "0",
      inputPricePerMillion: "1e500",
      outputPricePerMillion: "1",
    },
  ];

  for (const invalidFormValues of invalidFormCases) {
    assert.throws(() => parseMonthlyCostInput(invalidFormValues), RangeError);
  }
});

test("produces deterministic outputs across repeated calls", () => {
  const input = {
    inputTokens: 8_420_000,
    outputTokens: 1_950_000,
    inputPricePerMillion: 1.25,
    outputPricePerMillion: 5.75,
  };

  const first = calculateMonthlyCost(input);
  const second = calculateMonthlyCost(input);

  assert.deepEqual(first, second);
});


test("parses valid form inputs and rejects empty, negative, or invalid form values", () => {
  const validParsed = parseMonthlyCostInput({
    inputTokens: " 2000000 ",
    outputTokens: "500000",
    inputPricePerMillion: "0.15",
    outputPricePerMillion: ".6",
  });

  assert.deepEqual(validParsed, {
    inputTokens: 2_000_000,
    outputTokens: 500_000,
    inputPricePerMillion: 0.15,
    outputPricePerMillion: 0.6,
  });

  const invalidFormCases = [
    {
      inputTokens: "",
      outputTokens: "0",
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "   ",
      outputTokens: "0",
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "-10",
      outputTokens: "0",
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "-0",
      outputTokens: "0",
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "0",
      outputTokens: "0",
      inputPricePerMillion: "-0.5",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "1.5",
      outputTokens: "0",
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "0x10",
      outputTokens: "0",
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "abc",
      outputTokens: "0",
      inputPricePerMillion: "1",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "100",
      outputTokens: "0",
      inputPricePerMillion: "Infinity",
      outputPricePerMillion: "1",
    },
    {
      inputTokens: "100",
      outputTokens: "0",
      inputPricePerMillion: "1e500",
      outputPricePerMillion: "1",
    },
  ];

  for (const invalidFormValues of invalidFormCases) {
    assert.throws(() => parseMonthlyCostInput(invalidFormValues), RangeError);
  }
});

test("produces deterministic outputs across repeated calls", () => {
  const input = {
    inputTokens: 8_420_000,
    outputTokens: 1_950_000,
    inputPricePerMillion: 1.25,
    outputPricePerMillion: 5.75,
  };

  const first = calculateMonthlyCost(input);
  const second = calculateMonthlyCost(input);

  assert.deepEqual(first, second);
});