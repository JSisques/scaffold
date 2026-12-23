import { HealthAggregator } from "@jsisques/ddd-kit/application";
import type { IHealthIndicator } from "@jsisques/ddd-kit/application";
import { type INestApplication, Logger } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { HealthController } from "./health.controller";

describe("HealthController", () => {
  let app: INestApplication;
  let up = true;
  const database: IHealthIndicator = {
    name: "database",
    check: async () => {
      if (!up) {
        throw new Error("password=secret");
      }
      return { status: "healthy" };
    },
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: HealthAggregator,
          useValue: new HealthAggregator([database]),
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    up = true;
    jest.restoreAllMocks();
  });

  it("answers 200 on readiness when every indicator is healthy", async () => {
    const response = await request(app.getHttpServer()).get("/health/ready");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      status: "healthy",
      indicators: { database: { status: "healthy" } },
    });
  });

  it("answers 503 on readiness and logs the cause without leaking it", async () => {
    up = false;
    const log = jest
      .spyOn(Logger.prototype, "error")
      .mockImplementation(() => undefined);

    const response = await request(app.getHttpServer()).get("/health/ready");

    expect(response.status).toBe(503);
    expect(response.body).toEqual({
      status: "unhealthy",
      indicators: { database: { status: "unhealthy" } },
    });
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("database"),
      expect.stringContaining("password=secret"),
    );
  });

  it("answers 200 on liveness even when the database is down", async () => {
    up = false;

    const response = await request(app.getHttpServer()).get("/health/live");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: "healthy" });
  });
});
