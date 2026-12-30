const DEFAULT_PORT = 3000;

/**
 * Resolves a listening port from its environment value, PORT by default.
 * Unset or blank values fall back to the default; anything that is not an
 * integer between 1 and 65535 fails fast with a clear error.
 */
export function resolvePort(
  value: string | undefined,
  name = "PORT",
  fallback = DEFAULT_PORT,
): number {
  if (value === undefined || value.trim() === "") {
    return fallback;
  }
  const trimmed = value.trim();
  const port = Number(trimmed);
  if (!/^\d+$/.test(trimmed) || port < 1 || port > 65535) {
    throw new Error(`Invalid ${name}: "${value}"`);
  }
  return port;
}
