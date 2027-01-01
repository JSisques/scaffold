import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { accessToken } from "./fake-provider";
import { status as grpcStatus } from "@grpc/grpc-js";
import { startGrpcApp, unary } from "./grpc-app";
import { startApp } from "./start-app";

// Few, to use them up soon. `core.module.ts` reads it when it is imported.
const LIMIT = vi.hoisted(() => Number((process.env["RATE_LIMIT"] = "4")));

type Http = ReturnType<typeof request>;

// setup:if mcp
let token: string;
// setup:end

const TRANSPORTS: [string, number, (http: Http) => request.Test][] = [
  ["an unknown route", 404, (http) => http.get("/missing")],
  // setup:if graphql
  [
    "GraphQL",
    200,
    (http) => http.post("/graphql").send({ query: "{ __typename }" }),
  ],
  // setup:end
  // setup:if mcp
  [
    "MCP",
    200,
    (http) =>
      http
        .post("/mcp")
        .auth(token, { type: "bearer" })
        .set("accept", "application/json, text/event-stream")
        .send({ jsonrpc: "2.0", id: 1, method: "ping" }),
  ],
  // setup:end
  ["tRPC", 404, (http) => http.get("/trpc/missing")], // setup:if trpc
];

describe("Rate limit (e2e)", () => {
  let app: INestApplication;
  let http: Http;

  beforeEach(async () => {
    app = await startApp();
    token = await accessToken(); // setup:if mcp
    http = request(app.getHttpServer());
  });

  afterEach(async () => {
    await app.close();
  });

  const useUpTheLimit = async () => {
    for (let sent = 0; sent < LIMIT; sent++) {
      await http.get("/missing").expect(404);
    }
  };

  it.each(TRANSPORTS)(
    "answers 429 with problem details over %s",
    async (_name, _status, send) => {
      await useUpTheLimit();

      const response = await send(http).expect(429);

      expect(response.headers["content-type"]).toBe(
        "application/problem+json; charset=utf-8",
      );
      expect(response.body).toMatchObject({
        status: 429,
        code: "TOO_MANY_REQUESTS",
      });
      expect(Number(response.headers["retry-after"])).toBeGreaterThan(0);
    },
  );

  it("shares one count between the transports", async () => {
    for (let sent = 0; sent < LIMIT; sent++) {
      const [, status, send] = TRANSPORTS[sent % TRANSPORTS.length]!;
      await send(http).expect(status);
    }

    await http.get("/missing").expect(429);
  });

  it("never limits the probes", async () => {
    await useUpTheLimit();
    await http.get("/missing").expect(429);

    for (let sent = 0; sent <= LIMIT; sent++) {
      await http.get("/health/live").expect(200);
      await http.get("/health/ready").expect(200);
    }
  });

  it("ignores an X-Forwarded-For that the client makes up", async () => {
    await useUpTheLimit();

    await http
      .get("/missing")
      .set("x-forwarded-for", "203.0.113.7")
      .expect(429);
  });

  describe("behind a trusted proxy", () => {
    let proxied: INestApplication;

    beforeEach(async () => {
      // The tests call the app from the loopback.
      vi.stubEnv("TRUST_PROXY", "127.0.0.0/8,::1");
      proxied = await startApp();
    });

    afterEach(async () => {
      vi.unstubAllEnvs();
      await proxied.close();
    });

    const send = (forwardedFor: string) =>
      request(proxied.getHttpServer())
        .get("/missing")
        .set("x-forwarded-for", forwardedFor);

    it("counts each client apart", async () => {
      for (let sent = 0; sent < LIMIT; sent++) {
        await send("203.0.113.7").expect(404);
      }

      await send("203.0.113.7").expect(429);
      await send("203.0.113.8").expect(404);
    });

    it("ignores the address that the client wrote before the proxy", async () => {
      for (let sent = 0; sent < LIMIT; sent++) {
        await send(`198.51.100.${sent}, 203.0.113.7`).expect(404);
      }

      await send("198.51.100.99, 203.0.113.7").expect(429);
    });
  });
});

// setup:if grpc
describe("Rate limit over gRPC (e2e)", () => {
  it("counts the calls with the HTTP requests", async () => {
    const grpc = await startGrpcApp();
    const http = request(grpc.app.getHttpServer());
    const call = () =>
      unary((metadata, done) =>
        grpc.client.findNotesByCriteria({}, metadata, done),
      );

    for (let sent = 1; sent < LIMIT; sent++) {
      await call();
    }
    await http.get("/missing").expect(404);

    await expect(call()).rejects.toMatchObject({
      code: grpcStatus.RESOURCE_EXHAUSTED,
    });
    await http.get("/missing").expect(429);
    await grpc.close();
  });
});
// setup:end
