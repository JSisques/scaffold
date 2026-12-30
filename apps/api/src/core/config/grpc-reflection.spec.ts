import { describe, expect, it } from "vitest";
import { resolveGrpcReflection } from "./grpc-reflection";

describe("resolveGrpcReflection", () => {
  it.each([
    [undefined, false],
    ["", false],
    ["   ", false],
    ["false", false],
    ["true", true],
    [" true ", true],
  ])("resolves %j to %j", (value, expected) => {
    expect(resolveGrpcReflection(value)).toBe(expected);
  });

  it.each(["yes", "1", "TRUE"])("rejects %j with a clear error", (value) => {
    expect(() => resolveGrpcReflection(value)).toThrow(
      `Invalid GRPC_REFLECTION: "${value}", expected true or false`,
    );
  });
});
