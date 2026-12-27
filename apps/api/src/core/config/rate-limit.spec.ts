import { describe, expect, it } from "vitest";
import { resolveRateLimit } from "./rate-limit";

describe("resolveRateLimit", () => {
  it.each([undefined, "", "   "])("defaults to 100 when it is %j", (value) => {
    expect(resolveRateLimit(value)).toBe(100);
  });

  it.each([
    ["1", 1],
    [" 250 ", 250],
  ])("reads %j", (value, limit) => {
    expect(resolveRateLimit(value)).toBe(limit);
  });

  it.each(["0", "-1", "1.5", "1e3", "abc", "9007199254740992"])(
    "rejects %j",
    (value) => {
      expect(() => resolveRateLimit(value)).toThrow(
        `Invalid RATE_LIMIT: "${value}", expected an integer above 0`,
      );
    },
  );
});
