const DEFAULT_PORT = 3001;

/**
 * Resolves the listening port from the WORKER_PORT environment value, not from
 * PORT: `pnpm dev` gives that one to every app.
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
    throw new Error(`Invalid WORKER_PORT: "${value}"`);
  }
  return port;
}
