import { currentExecutionContext } from "@jsisques/ddd-kit/application";
import { Controller, Get, type INestApplication } from "@nestjs/common";
import { Test } from "@nestjs/testing";
import request from "supertest";
import { ContextModule } from "./context.module";

@Controller("probe")
class ProbeController {
  @Get()
  async probe(): Promise<unknown> {
    await new Promise((resolve) => setImmediate(resolve));
    return currentExecutionContext();
  }
}

describe("ExecutionContextMiddleware", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [ContextModule],
      controllers: [ProbeController],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it("makes the context visible to a controller and echoes the client id", async () => {
    const response = await request(app.getHttpServer())
      .get("/probe")
      .set("x-correlation-id", "client-id")
      .expect(200);

    expect(response.headers["x-correlation-id"]).toBe("client-id");
    expect(response.body).toEqual({
      correlationId: "client-id",
      causationId: null,
      userId: null,
      tenantId: null,
    });
  });

  it("generates an id when the client sends none", async () => {
    const response = await request(app.getHttpServer()).get("/probe");

    expect(response.headers["x-correlation-id"]).toMatch(/^[0-9a-f-]{36}$/);
    expect(response.body.correlationId).toBe(
      response.headers["x-correlation-id"],
    );
  });

  it("answers the id on an unknown route too", async () => {
    const response = await request(app.getHttpServer())
      .get("/missing")
      .set("x-correlation-id", "client-id")
      .expect(404);

    expect(response.headers["x-correlation-id"]).toBe("client-id");
  });
});
