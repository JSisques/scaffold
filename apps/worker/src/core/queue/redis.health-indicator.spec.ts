import { describe, expect, it, vi } from "vitest";
import type { Redis } from "ioredis";
import { RedisHealthIndicator } from "./redis.health-indicator";

const indicator = (status: string, ping = vi.fn().mockResolvedValue("PONG")) =>
  new RedisHealthIndicator({ status, ping } as unknown as Redis);

describe("RedisHealthIndicator", () => {
  it("is healthy when a ready connection answers the ping", async () => {
    await expect(indicator("ready").check()).resolves.toEqual({
      status: "healthy",
    });
  });

  // A command of a lost connection waits until it is back.
  it.each(["connecting", "reconnecting", "end"])(
    "is unhealthy at once, without a ping, when %s",
    async (status) => {
      const ping = vi.fn();

      await expect(indicator(status, ping).check()).resolves.toEqual({
        status: "unhealthy",
      });
      expect(ping).not.toHaveBeenCalled();
    },
  );

  it("fails when the ping does", async () => {
    const ping = vi.fn().mockRejectedValue(new Error("down"));

    await expect(indicator("ready", ping).check()).rejects.toThrow("down");
  });
});
