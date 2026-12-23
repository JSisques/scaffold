import type { INestApplication } from "@nestjs/common";
import { Logger } from "@nestjs/common";
import { APP_FILTER } from "@nestjs/core";
import { Test } from "@nestjs/testing";
import { McpToolRegistry } from "@jsisques/ddd-kit/mcp";
import request from "supertest";
import { ProblemDetailsExceptionFilter } from "../../shared/transport/shared/exception-filters/problem-details/problem-details.exception-filter";
import { BusesModule } from "../buses/buses.module";
import { ErrorsModule } from "../errors/errors.module";
import { McpModule } from "./mcp.module";

describe("McpModule", () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [BusesModule, ErrorsModule, McpModule],
      providers: [
        { provide: APP_FILTER, useClass: ProblemDetailsExceptionFilter },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    app.get(McpToolRegistry).register({
      name: "boom",
      description: "fails",
      createMessage: () => {
        throw new Error("password=secret");
      },
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const call = (method: string, params: unknown) =>
    request(app.getHttpServer())
      .post("/mcp")
      .set("accept", "application/json, text/event-stream")
      .send({ jsonrpc: "2.0", id: 1, method, params });

  it.each(["get", "put", "delete", "patch"] as const)(
    "answers 405 to %s",
    async (method) => {
      const response = await request(app.getHttpServer())[method]("/mcp");

      expect(response.status).toBe(405);
      expect(response.headers["allow"]).toBe("POST");
    },
  );

  it("lists the registered tools without a session", async () => {
    const response = await call("tools/list", {}).expect(200);

    expect(response.text).toContain('"name":"boom"');
    expect(response.headers["mcp-session-id"]).toBeUndefined();
  });

  it("logs an internal error of a tool and does not leak it", async () => {
    const log = jest
      .spyOn(Logger.prototype, "error")
      .mockImplementation(() => undefined);

    const response = await call("tools/call", { name: "boom" }).expect(200);

    expect(response.text).toContain("INTERNAL_ERROR");
    expect(response.text).not.toContain("secret");
    expect(log).toHaveBeenCalledWith(
      expect.stringContaining("boom"),
      expect.stringContaining("password=secret"),
    );
  });
});
