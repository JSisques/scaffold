import type { JWTPayload } from "jose";

/** A claim by its name, which may have dots, or else by its path. */
function claimOf(payload: JWTPayload, name: string): unknown {
  if (Object.hasOwn(payload, name)) return payload[name];
  return name
    .split(".")
    .reduce<unknown>(
      (value, key) =>
        typeof value === "object" && value !== null && Object.hasOwn(value, key)
          ? (value as Record<string, unknown>)[key]
          : undefined,
      payload,
    );
}

/** A list, or a text separated by spaces, as `scope` is. */
export function permissionsOf(
  payload: JWTPayload,
  claim: string,
): ReadonlySet<string> {
  const value = claimOf(payload, claim);
  const list = typeof value === "string" ? value.split(" ") : value;
  return new Set(
    Array.isArray(list)
      ? list.filter(
          (item): item is string => Boolean(item) && typeof item === "string",
        )
      : [],
  );
}

export function tenantOf(payload: JWTPayload, claim: string): string | null {
  const value = claimOf(payload, claim);
  return typeof value === "string" && value ? value : null;
}
