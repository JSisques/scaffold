/**
 * Resolves the reflection of gRPC from the GRPC_REFLECTION environment value:
 * off when unset or blank, and anything that is not true or false fails fast.
 */
export function resolveGrpcReflection(value: string | undefined): boolean {
  const trimmed = value?.trim();
  if (!trimmed || trimmed === "false") {
    return false;
  }
  if (trimmed !== "true") {
    throw new Error(
      `Invalid GRPC_REFLECTION: "${value}", expected true or false`,
    );
  }
  return true;
}
