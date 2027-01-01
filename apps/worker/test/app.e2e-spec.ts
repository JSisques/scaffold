// Needs PostgreSQL and Redis. "Down" is a port where nothing listens.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { ILogger } from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import type { INestApplication } from "@nestjs/common";
import { startApp } from "./start-app";

const ready = async (app: INestApplication) => {
  const response = await fetch(`${await app.getUrl()}/health/ready`);
  return { status: response.status, body: await response.json() };
};
const healthy = { status: "healthy" };
const unhealthy = { status: "unhealthy" };

describe("App (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it("is alive and, with both services up, ready", async () => {
    const live = await fetch(`${await app.getUrl()}/health/live`);

    expect(live.status).toBe(200);
    await vi.waitFor(async () =>
      expect(await ready(app)).toEqual({
        status: 200,
        body: {
          status: "healthy",
          indicators: {
            database: healthy,
            jobs: healthy,
            schedules: healthy, // setup:if heartbeat
          },
        },
      }),
    );
  });
});

describe.each([
  ["DATABASE_URL", "postgres://none:none@localhost:1/none", "database"],
  ["REDIS_URL", "redis://localhost:1", "jobs"],
])("App with a %s that does not answer (e2e)", (name, down, indicator) => {
  const url = process.env[name];
  let app: INestApplication;

  beforeAll(async () => {
    process.env[name] = down;
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
    process.env[name] = url;
    vi.restoreAllMocks();
  });

  it("is alive but not ready", async () => {
    vi.spyOn(app.get<ILogger>(LOGGER), "log").mockImplementation(
      () => undefined,
    );
    const live = await fetch(`${await app.getUrl()}/health/live`);

    expect(live.status).toBe(200);
    await vi.waitFor(async () =>
      expect(await ready(app)).toEqual({
        status: 503,
        body: {
          status: "unhealthy",
          indicators: {
            database: indicator === "database" ? unhealthy : healthy,
            jobs: indicator === "jobs" ? unhealthy : healthy,
            schedules: indicator === "jobs" ? unhealthy : healthy, // setup:if heartbeat
          },
        },
      }),
    );
  });
});
