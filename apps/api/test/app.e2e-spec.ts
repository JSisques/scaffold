import type { INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { AppModule } from "../src/app.module";

async function start(): Promise<INestApplication> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  const app = moduleRef.createNestApplication();
  await app.init();
  return app;
}

describe("App (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await start();
  });

  afterAll(async () => {
    await app.close();
  });

  it("GET /health/live answers 200", async () => {
    const response = await request(app.getHttpServer())
      .get("/health/live")
      .set("x-correlation-id", "e2e")
      .expect(200);

    expect(response.body).toEqual({ status: "healthy" });
    expect(response.headers["x-correlation-id"]).toBe("e2e");
  });

  it("GET /health/ready answers 200", async () => {
    const response = await request(app.getHttpServer())
      .get("/health/ready")
      .expect(200);

    expect(response.body).toEqual({
      status: "healthy",
      indicators: {},
    });
  });

  it("answers an unknown route with problem details", async () => {
    const response = await request(app.getHttpServer())
      .get("/missing")
      .expect(404);

    expect(response.headers["content-type"]).toBe("application/problem+json");
    expect(response.body).toMatchObject({ status: 404, code: "NOT_FOUND" });
  });
});
