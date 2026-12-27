const TRACES_PROTOCOLS = ["http:", "https:"];

/**
 * Resolves where the traces go from the OTEL_EXPORTER_OTLP_ENDPOINT environment
 * value. Unset or blank values turn the traces off. Anything that is not an
 * HTTP URL fails, with an error that never has it: it may hold a password.
 */
export function resolveTracesEndpoint(
  value: string | undefined,
): string | undefined {
  const endpoint = value?.trim();
  if (!endpoint) {
    return undefined;
  }
  if (
    !URL.canParse(endpoint) ||
    !TRACES_PROTOCOLS.includes(new URL(endpoint).protocol)
  ) {
    throw new Error(
      "Invalid OTEL_EXPORTER_OTLP_ENDPOINT: expected an http:// or https:// URL",
    );
  }
  return endpoint;
}
