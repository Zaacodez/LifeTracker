export const MONEY_REGEX = /^\d{1,13}(\.\d{1,2})?$/;
export const SIGNED_MONEY_REGEX = /^-?\d{1,13}(\.\d{1,2})?$/;

const MAX_SAFE_CENTS = 99_999_999_999_999; // 13 integer digits + 2 decimal digits

function normalizeInput(value: string | number): string {
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new Error("Monetary value must be a finite number");
    }
    return value.toFixed(2);
  }
  return value.trim();
}

function parseMatchedCents(normalized: string): number {
  const isNegative = normalized.startsWith("-");
  const unsigned = isNegative ? normalized.slice(1) : normalized;
  const [wholePart = "0", fracPart = ""] = unsigned.split(".");
  const paddedFrac = fracPart.padEnd(2, "0");
  const cents = Number(wholePart) * 100 + Number(paddedFrac);

  if (!Number.isSafeInteger(cents) || cents > MAX_SAFE_CENTS) {
    throw new Error("Monetary value exceeds fixed-precision bounds");
  }

  return isNegative && cents !== 0 ? -cents : cents;
}

/**
 * Parses a non-negative decimal string/number into integer minor units (cents)
 * without floating-point arithmetic. Rejects negative numbers and > 2 decimals.
 */
export function parseMoneyToCents(value: string | number): number {
  const normalized = normalizeInput(value);
  if (!MONEY_REGEX.test(normalized)) {
    throw new Error(`Invalid monetary amount: "${normalized}"`);
  }
  return parseMatchedCents(normalized);
}

/**
 * Parses a strictly positive monetary amount (> 0.00) into integer cents.
 */
export function parsePositiveMoneyToCents(value: string | number): number {
  const cents = parseMoneyToCents(value);
  if (cents <= 0) {
    throw new Error("Monetary amount must be greater than zero");
  }
  return cents;
}

/**
 * Parses a signed decimal string/number (supports negative balances) into integer cents.
 */
export function parseSignedMoneyToCents(value: string | number): number {
  const normalized = normalizeInput(value);
  if (!SIGNED_MONEY_REGEX.test(normalized)) {
    throw new Error(`Invalid signed monetary amount: "${normalized}"`);
  }
  return parseMatchedCents(normalized);
}

export function centsToDecimalString(cents: number): string {
  if (!Number.isSafeInteger(cents)) {
    throw new Error("Cents must be a safe integer");
  }
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${sign}${whole}.${frac}`;
}

export function addCents(a: number, b: number): number {
  const res = a + b;
  if (!Number.isSafeInteger(res)) throw new Error("Monetary integer overflow");
  return res;
}

export function subtractCents(a: number, b: number): number {
  const res = a - b;
  if (!Number.isSafeInteger(res)) throw new Error("Monetary integer overflow");
  return res;
}

export function sumCents(values: readonly number[]): number {
  return values.reduce((acc, item) => addCents(acc, item), 0);
}

export function percentageOf(partCents: number, totalCents: number): number {
  if (totalCents <= 0) return 0;
  return Math.round((partCents / totalCents) * 1000) / 10;
}

export function formatCurrency(
  cents: number,
  currency = "USD",
  locale = "en-US",
): string {
  const amount = cents / 100;
  try {
    return new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(amount);
  }
}
