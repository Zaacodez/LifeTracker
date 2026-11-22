import "server-only";

type LogLevel = "info" | "warn" | "error";

const REDACTED_KEYS = new Set([
  "password",
  "token",
  "secret",
  "apikey",
  "api_key",
  "authorization",
  "cookie",
  "cookies",
  "amount",
  "balance",
  "prompt",
]);

function scrubMeta(meta?: Record<string, unknown>): Record<string, unknown> | undefined {
  if (!meta) return undefined;
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(meta)) {
    const normalized = key.toLowerCase();
    if (REDACTED_KEYS.has(normalized)) {
      cleaned[key] = "[REDACTED]";
    } else if (value instanceof Error) {
      cleaned[key] = { name: value.name, message: value.message };
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}

function writeLog(level: LogLevel, module: string, message: string, meta?: Record<string, unknown>) {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    module,
    message,
    ...(meta ? { meta: scrubMeta(meta) } : {}),
  };

  const line = JSON.stringify(entry);
  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export const logger = {
  info: (module: string, message: string, meta?: Record<string, unknown>) =>
    writeLog("info", module, message, meta),
  warn: (module: string, message: string, meta?: Record<string, unknown>) =>
    writeLog("warn", module, message, meta),
  error: (module: string, message: string, meta?: Record<string, unknown>) =>
    writeLog("error", module, message, meta),
};
