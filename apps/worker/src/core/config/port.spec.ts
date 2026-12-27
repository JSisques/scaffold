import { describe, expect, it } from "vitest";
import { resolvePort } from "./port";

describe("resolvePort", () => {
  it.each([
    [undefined, 3001],
    ["", 3001],
    ["   ", 3001],
    ["4000", 4000],
    ["1", 1],
    ["65535", 65535],
  ])("resolves %j to %j", (value, expected) => {
    expect(resolvePort(value)).toBe(expected);
  });

  it.each(["abc", "0", "70000", "3.5", "-1", "80a"])(
    "rejects %j with a clear error",
    (value) => {
      expect(() => resolvePort(value)).toThrow(
        `Invalid WORKER_PORT: "${value}"`,
      );
    },
  );
});
