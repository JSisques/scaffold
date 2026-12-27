import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createServer, type Server, type Socket } from "node:net";
import { MikroORM } from "@mikro-orm/core";
import type { ILogger } from "@jsisques/ddd-kit/application";
import { METRICS } from "@jsisques/nestjs-kit/cqrs";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { mikroOrmOptions } from "../src/core/database/mikro-orm.options";
import { startApp } from "./start-app";

describe("App (e2e)", () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await startApp();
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

  it("GET /health/ready answers 200 with the database up", async () => {
    const response = await request(app.getHttpServer())
      .get("/health/ready")
      .expect(200);

    expect(response.body).toEqual({
      status: "healthy",
      indicators: { database: { status: "healthy" } },
    });
  });

  it("answers an unknown route with problem details", async () => {
    const response = await request(app.getHttpServer())
      .get("/missing")
      .expect(404);

    expect(response.headers["content-type"]).toBe(
      "application/problem+json; charset=utf-8",
    );
    expect(response.body).toMatchObject({ status: 404, code: "NOT_FOUND" });
  });

  it("neither records nor serves metrics without a token for them", async () => {
    await request(app.getHttpServer()).get("/metrics").expect(404);

    expect(() => app.get(METRICS, { strict: false })).toThrow();
  });
});

describe("App without a database (e2e)", () => {
  const url = process.env["DATABASE_URL"];
  let app: INestApplication;

  beforeAll(async () => {
    // Nothing listens on port 1.
    process.env["DATABASE_URL"] = "postgres://none:none@localhost:1/none";
    app = await startApp();
  });

  afterAll(async () => {
    await app.close();
    process.env["DATABASE_URL"] = url;
    vi.restoreAllMocks();
  });

  it("is alive but not ready", async () => {
    const log = vi
      .spyOn(app.get<ILogger>(LOGGER), "log")
      .mockImplementation(() => undefined);

    await request(app.getHttpServer()).get("/health/live").expect(200);
    const response = await request(app.getHttpServer())
      .get("/health/ready")
      .expect(503);

    expect(response.body).toEqual({
      status: "unhealthy",
      indicators: { database: { status: "unhealthy" } },
    });
    expect(log).toHaveBeenCalledWith(
      "warn",
      expect.any(String),
      expect.objectContaining({ indicator: "database" }),
    );
  });
});

describe("App with a database that never answers (e2e)", () => {
  const url = process.env["DATABASE_URL"];
  const sockets: Socket[] = [];
  let silent: Server;
  let app: INestApplication;

  beforeAll(async () => {
    silent = createServer((socket) => {
      sockets.push(socket.on("error", () => undefined));
    });
    await new Promise<void>((done) => silent.listen(0, done));
    const { port } = silent.address() as { port: number };
    process.env["DATABASE_URL"] = `postgres://a:b@localhost:${port}/c`;
    app = await startApp();
  });

  afterAll(async () => {
    process.env["DATABASE_URL"] = url;
    sockets.forEach((socket) => socket.destroy());
    await new Promise((done) => silent.close(done));
  });

  it("fails the query and shuts down instead of hanging", async () => {
    const { em } = app.get(MikroORM);

    await expect(em.getConnection().execute("select 1")).rejects.toThrow();
    await app.close();
  }, 15_000);
});

describe("Statement timeout (e2e)", () => {
  const timeoutOf = async (orm: MikroORM) => {
    const [row] = await orm.em
      .getConnection()
      .execute("show statement_timeout");
    return row.statement_timeout;
  };

  it("makes PostgreSQL cancel the long statements of the app", async () => {
    const app = await startApp();

    await expect(timeoutOf(app.get(MikroORM))).resolves.toBe("30s");
    await app.close();
  });

  it("does not limit the migrations", async () => {
    const orm = await MikroORM.init(
      mikroOrmOptions(process.env["DATABASE_URL"]!),
    );

    await expect(timeoutOf(orm)).resolves.toBe("0");
    await orm.close();
  });
});
