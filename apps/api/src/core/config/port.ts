const DEFAULT_PORT = 3000;

/**
 * Resolves the listening port from the PORT environment value.
 * Unset or blank values fall back to the default; anything that is not an
 * integer between 1 and 65535 fails fast with a clear error.
 */
export function resolvePort(value: string | undefined): number {
  if (value === undefined || value.trim() === "") {
    return DEFAULT_PORT;
  }
  const trimmed = value.trim();
  const port = Number(trimmed);
  if (!/^\d+$/.test(trimmed) || port < 1 || port > 65535) {
    throw new Error(`Invalid PORT: "${value}"`);
  }
  return port;
}
