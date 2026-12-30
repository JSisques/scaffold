import { describe, expect, it } from "vitest";
import { resolvePort } from "./port";

describe("resolvePort", () => {
  it.each([
    [undefined, 3000],
    ["", 3000],
    ["   ", 3000],
    ["4000", 4000],
    ["1", 1],
    ["65535", 65535],
  ])("resolves %j to %j", (value, expected) => {
    expect(resolvePort(value)).toBe(expected);
  });

  it("resolves another variable, with its own default and name", () => {
    expect(resolvePort(undefined, "GRPC_PORT", 50051)).toBe(50051);
    expect(resolvePort("6000", "GRPC_PORT", 50051)).toBe(6000);
    expect(() => resolvePort("70000", "GRPC_PORT", 50051)).toThrow(
      'Invalid GRPC_PORT: "70000"',
    );
  });

  it.each(["abc", "0", "70000", "3.5", "-1", "80a"])(
    "rejects %j with a clear error",
    (value) => {
      expect(() => resolvePort(value)).toThrow(`Invalid PORT: "${value}"`);
    },
  );
});
