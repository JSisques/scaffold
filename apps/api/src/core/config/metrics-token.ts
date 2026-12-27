/**
 * Resolves the token of `/metrics` from the METRICS_TOKEN environment value.
 * Unset or blank values turn the metrics off. Anything that is not a
 * bearer token (RFC 6750) fails, with an error that never has it.
 */
export function resolveMetricsToken(
  value: string | undefined,
): string | undefined {
  const token = value?.trim();
  if (!token) {
    return undefined;
  }
  if (!/^[\w.~+/-]+=*$/.test(token)) {
    throw new Error(
      "Invalid METRICS_TOKEN: expected only letters, digits and -._~+/=",
    );
  }
  return token;
}
