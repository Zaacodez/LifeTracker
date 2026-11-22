const FORMULA_PREFIX_REGEX = /^[=+\-@\t\r]/;

/**
 * Neutralizes spreadsheet formula injection (CSV injection) by prefixing leading
 * formula triggers with a single quote, and applies RFC-4180 CSV quoting.
 */
export function sanitizeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = typeof value === "object" ? JSON.stringify(value) : String(value);

  if (FORMULA_PREFIX_REGEX.test(str)) {
    str = `'${str}`;
  }

  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function rowsToCsv<T extends Record<string, unknown>>(
  columns: readonly string[],
  rows: readonly T[],
): string {
  const header = columns.map(sanitizeCsvCell).join(",");
  const lines = rows.map((row) => columns.map((col) => sanitizeCsvCell(row[col])).join(","));
  return [header, ...lines].join("\r\n");
}

export function shiftMonthPrefix(monthPrefix: string, deltaMonths: number): string {
  const [y, m] = monthPrefix.split("-").map(Number);
  const dt = new Date(Date.UTC(y!, (m ?? 1) - 1 + deltaMonths, 1));
  return dt.toISOString().slice(0, 7);
}
