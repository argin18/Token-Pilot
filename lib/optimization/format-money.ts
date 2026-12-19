import type { ExactMoney } from "./types.ts";

const MAX_DISPLAY_SCALE = 1000;
const MAX_DISPLAY_DIGITS = 1000;

export function formatExactMoney(value: ExactMoney): string {
  if (
    !value ||
    value.currency !== "USD" ||
    typeof value.coefficient !== "string" ||
    !/^\d+$/.test(value.coefficient) ||
    value.coefficient.length > MAX_DISPLAY_DIGITS ||
    !Number.isSafeInteger(value.scale) ||
    value.scale < 0 ||
    value.scale > MAX_DISPLAY_SCALE
  ) {
    throw new RangeError("Cannot display invalid exact USD money.");
  }

  const coefficient = value.coefficient.replace(/^0+(?=\d)/, "");
  if (coefficient === "0") {
    return "$0.00";
  }

  const wholeDigits = value.scale === 0
    ? coefficient
    : coefficient.length > value.scale
      ? coefficient.slice(0, -value.scale)
      : "0";
  const rawFraction = value.scale === 0
    ? ""
    : coefficient.length > value.scale
      ? coefficient.slice(-value.scale)
      : coefficient.padStart(value.scale, "0");
  const fraction = rawFraction.replace(/0+$/, "");
  const visibleFraction = fraction.length === 0
    ? "00"
    : fraction.length === 1
      ? fraction.padEnd(2, "0")
      : fraction;

  return `$${BigInt(wholeDigits).toLocaleString("en-US")}.${visibleFraction}`;
}