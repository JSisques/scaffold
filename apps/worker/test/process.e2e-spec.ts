// Runs the built app. Needs PostgreSQL and Redis.
import { setTimeout as sleep } from "node:timers/promises";
import { describe, expect, it, vi } from "vitest";
import { freePort, readiness, runApp } from "./child-app";
import { redisProxy } from "./redis-proxy";

describe("Start (e2e)", () => {
  it.each([
    ["DATABASE_URL", undefined, "Missing DATABASE_URL"],
    ["REDIS_URL", undefined, "Missing REDIS_URL"],
    ["DATABASE_URL", "mysql://a:hunter2@localhost/db", "Invalid DATABASE_URL"],
    ["REDIS_URL", "http://a:hunter2@localhost", "Invalid REDIS_URL"],
    [
      "OTEL_EXPORTER_OTLP_ENDPOINT",
      "ftp://a:hunter2@localhost",
      "Invalid OTEL_EXPORTER_OTLP_ENDPOINT",
    ],
  ])("does not start with %s set to %s", async (name, value, message) => {
    const app = runApp({ [name]: value, WORKER_PORT: `${await freePort()}` });

    await expect(app.exit).resolves.toBe(1);
    expect(app.output()).toContain(message);
    expect(app.output()).not.toContain("hunter2");
  });
});

describe("SIGTERM (e2e)", () => {
  it("ends a process that started with Redis down", async () => {
    const port = await freePort();
    const app = runApp({
      WORKER_PORT: `${port}`,
      REDIS_URL: `redis://localhost:${await freePort()}`,
    });
    await expect(readiness(app.child, port)).resolves.toMatchObject({
      status: 503,
    });

    app.child.kill("SIGTERM");

    await expect(app.exit).resolves.toBe(0);
  }, 20_000);

  it("ends a process that lost Redis", async () => {
    const proxy = await redisProxy();
    const port = await freePort();
    const app = runApp({ WORKER_PORT: `${port}`, REDIS_URL: proxy.url });
    await vi.waitFor(
      async () => expect((await readiness(app.child, port)).status).toBe(200),
      { timeout: 10_000 },
    );
    // Time for the workers to start taking jobs.
    await sleep(1_000);
    proxy.cut();
    await sleep(1_000);

    app.child.kill("SIGTERM");

    await expect(app.exit).resolves.toBe(0);
  }, 20_000);
});
