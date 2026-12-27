const DEFAULT_RATE_LIMIT = 100;

/**
 * Resolves how many requests a client can send per minute from the RATE_LIMIT
 * environment value. Unset or blank values fall back to the default; anything
 * that is not an integer above 0 fails fast with a clear error.
 */
export function resolveRateLimit(value: string | undefined): number {
  if (value === undefined || value.trim() === "") {
    return DEFAULT_RATE_LIMIT;
  }
  const trimmed = value.trim();
  const limit = Number(trimmed);
  if (!/^\d+$/.test(trimmed) || limit < 1 || !Number.isSafeInteger(limit)) {
    throw new Error(
      `Invalid RATE_LIMIT: "${value}", expected an integer above 0`,
    );
  }
  return limit;
}
