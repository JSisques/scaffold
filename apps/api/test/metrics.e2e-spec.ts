import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { startApp } from "./start-app";

// `core.module.ts` reads it when it is imported.
const TOKEN = vi.hoisted(
  () => (process.env["METRICS_TOKEN"] = "e2e-metrics-token"),
);

describe("Metrics (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
  });

  it.each([
    ["no credentials", {}],
    ["another token", { authorization: "Bearer another" }],
    ["another scheme", { authorization: `Basic ${TOKEN}` }],
  ])("answers 401 and no metric to %s", async (_name, headers) => {
    const response = await request(app.getHttpServer())
      .get("/metrics")
      .set(headers)
      .expect(401);

    expect(response.text).toBe("");
  });

  it("serves the metrics of the process with the token", async () => {
    const { text } = await request(app.getHttpServer())
      .get("/metrics")
      .auth(TOKEN, { type: "bearer" })
      .expect(200);

    expect(text).toMatch(/^process_cpu_time_total\{/m);
    expect(text).toMatch(/^process_memory_usage /m);
    expect(text).toMatch(/^nodejs_eventloop_time_total\{/m);
  });
});
