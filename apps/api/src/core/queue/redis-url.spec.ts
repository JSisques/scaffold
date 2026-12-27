import { describe, expect, it } from "vitest";
import { resolveRedisUrl } from "./redis-url";

describe("resolveRedisUrl", () => {
  it.each(["redis://localhost:6379", "rediss://user:pass@host:1/2"])(
    "accepts %s",
    (url) => {
      expect(resolveRedisUrl(` ${url} `)).toBe(url);
    },
  );

  it.each([undefined, "", "  "])("asks for a missing one: %j", (value) => {
    expect(() => resolveRedisUrl(value)).toThrow(
      "Missing REDIS_URL: set it to a Redis URL",
    );
  });

  it.each(["localhost:6379", "http://a:hunter2@localhost", "hunter2"])(
    "rejects %s without showing it",
    (value) => {
      expect(() => resolveRedisUrl(value)).toThrow(
        new Error("Invalid REDIS_URL: expected a redis:// or rediss:// URL"),
      );
    },
  );
});
