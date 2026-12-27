import { describe, expect, it } from "vitest";
import { resolveMetricsToken } from "./metrics-token";

describe("resolveMetricsToken", () => {
  it.each([undefined, "", "   "])("has no token when it is %j", (value) => {
    expect(resolveMetricsToken(value)).toBeUndefined();
  });

  it.each(["s3cret-token", " s3cret-token\n"])("reads %j", (value) => {
    expect(resolveMetricsToken(value)).toBe("s3cret-token");
  });

  it.each(["two words", "line\nbreak", "contraseña", "quo'te"])(
    "rejects %j without echoing it",
    (value) => {
      expect(() => resolveMetricsToken(value)).toThrow(
        /^Invalid METRICS_TOKEN: expected only letters, digits and -._~\+\/=$/,
      );
    },
  );
});
