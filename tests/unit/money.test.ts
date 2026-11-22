import { describe, expect, it } from "vitest";
import {
  addCents,
  centsToDecimalString,
  formatCurrency,
  parseMoneyToCents,
  parsePositiveMoneyToCents,
  parseSignedMoneyToCents,
  percentageOf,
  subtractCents,
  sumCents,
} from "@/lib/money";

describe("fixed-precision money utilities", () => {
  it("avoids floating-point drift on decimal addition", () => {
    const a = parseMoneyToCents("0.10");
    const b = parseMoneyToCents("0.20");
    expect(addCents(a, b)).toBe(30);
    expect(centsToDecimalString(addCents(a, b))).toBe("0.30");
  });

  it("parses valid positive and zero monetary amounts", () => {
    expect(parseMoneyToCents("0")).toBe(0);
    expect(parseMoneyToCents("0.00")).toBe(0);
    expect(parseMoneyToCents("123.4")).toBe(12340);
    expect(parseMoneyToCents("3420.50")).toBe(342050);
    expect(parsePositiveMoneyToCents("0.01")).toBe(1);
    expect(() => parsePositiveMoneyToCents("0.00")).toThrow();
  });

  it("rejects negative, >2 decimal, and non-numeric inputs", () => {
    expect(() => parseMoneyToCents("-10.00")).toThrow();
    expect(() => parseMoneyToCents("10.123")).toThrow();
    expect(() => parseMoneyToCents("abc")).toThrow();
    expect(() => parseMoneyToCents(Number.NaN)).toThrow();
    expect(() => parseMoneyToCents(Number.POSITIVE_INFINITY)).toThrow();
  });

  it("handles signed ledger balances accurately", () => {
    expect(parseSignedMoneyToCents("-1250.50")).toBe(-125050);
    expect(centsToDecimalString(-125050)).toBe("-1250.50");
    expect(centsToDecimalString(-5)).toBe("-0.05");
    expect(subtractCents(1000, 1500)).toBe(-500);
  });

  it("supports large 13-digit PostgreSQL NUMERIC(15,2) bounds", () => {
    const maxVal = "999999999999.99";
    const cents = parseMoneyToCents(maxVal);
    expect(centsToDecimalString(cents)).toBe(maxVal);
  });

  it("computes sums, percentages, and formatted currency", () => {
    expect(sumCents([1050, 2025, 925])).toBe(4000);
    expect(percentageOf(41200, 45000)).toBe(91.6);
    expect(percentageOf(100, 0)).toBe(0);
    expect(formatCurrency(342050, "USD", "en-US")).toBe("$3,420.50");
  });
});
