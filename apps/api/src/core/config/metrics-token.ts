/**
 * Resolves the token of `/metrics` from the METRICS_TOKEN environment value.
 * Unset or blank values turn the metrics off. A token that no Authorization
 * header can carry fails, with an error that never has it.
 */
export function resolveMetricsToken(
  value: string | undefined,
): string | undefined {
  const token = value?.trim();
  if (!token) {
    return undefined;
  }
  if (!/^[\x21-\x7e]+$/.test(token)) {
    throw new Error(
      "Invalid METRICS_TOKEN: expected ASCII characters without spaces",
    );
  }
  return token;
}
