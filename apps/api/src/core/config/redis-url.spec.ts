import { describe, expect, it } from "vitest";
import { resolveRedisUrl } from "./redis-url";

describe("resolveRedisUrl", () => {
  it.each([
    "redis://localhost:6379",
    "rediss://user:s3cret@redis.example:6380/2",
    " redis://localhost:6379\n",
  ])("reads %j", (value) => {
    expect(resolveRedisUrl(value)).toBe(value.trim());
  });

  it.each([undefined, "", "   "])(
    "names the missing variable when it is %j",
    (value) => {
      expect(() => resolveRedisUrl(value)).toThrow("Missing REDIS_URL");
    },
  );

  it.each([
    "localhost:6379",
    "redis:6379",
    "redis://",
    "s3cret",
    "http://user:s3cret@localhost:6379",
  ])("rejects %j without echoing it", (value) => {
    expect(() => resolveRedisUrl(value)).toThrow(
      /^Invalid REDIS_URL: expected a redis:\/\/ or rediss:\/\/ URL$/,
    );
  });
});
