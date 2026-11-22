import { describe, expect, it } from "vitest";
import { AI_TOOL_SPECS, chatRequestSchema, validateProposalPayload } from "@/modules/ai/schema";
import { rowsToCsv, sanitizeCsvCell } from "@/modules/reports/service";

describe("AI security boundaries and CSV export sanitization", () => {
  it("never exposes userId or user_id as an LLM tool parameter", () => {
    expect(AI_TOOL_SPECS.length).toBe(9);
    for (const tool of AI_TOOL_SPECS) {
      const paramNames = Object.keys(tool.parameters.properties).map((p) => p.toLowerCase());
      expect(paramNames).not.toContain("userid");
      expect(paramNames).not.toContain("user_id");
      expect(paramNames).not.toContain("sql");
      expect(paramNames).not.toContain("query");
    }
  });

  it("enforces prompt length and strict proposal payload validation", () => {
    expect(chatRequestSchema.safeParse({ message: "a".repeat(2001) }).success).toBe(false);
    expect(chatRequestSchema.safeParse({ message: "How much did I spend?" }).success).toBe(true);

    expect(
      validateProposalPayload("upsert_budget", {
        categoryName: "Dining",
        monthDate: "2026-11-01",
        limitAmount: "-50.00",
      }).success,
    ).toBe(false);

    expect(
      validateProposalPayload("upsert_budget", {
        categoryName: "Dining",
        monthDate: "2026-11-01",
        limitAmount: "400.00",
        alertThresholdPct: 80,
      }).success,
    ).toBe(true);
  });

  it("neutralizes spreadsheet formula injection in CSV exports", () => {
    expect(sanitizeCsvCell("=SUM(A1:A10)")).toBe("'=SUM(A1:A10)");
    expect(sanitizeCsvCell("+cmd|' /C calc'!A0")).toBe("'+cmd|' /C calc'!A0");
    expect(sanitizeCsvCell("-2+3")).toBe("'-2+3");
    expect(sanitizeCsvCell("@HYPERLINK(\"http://evil.example\")")).toBe(
      "\"'@HYPERLINK(\"\"http://evil.example\"\")\"",
    );

    const csv = rowsToCsv(
      ["merchant", "amount"],
      [{ merchant: "=1+1, Inc.", amount: "12.50" }],
    );
    expect(csv).toContain("\"'=1+1, Inc.\",12.50");
  });
});
