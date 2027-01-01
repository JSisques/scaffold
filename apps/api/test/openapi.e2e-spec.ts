// Checks `openapi.json` against the real answers. Needs the migrations applied.
import path from "node:path";
import SwaggerParser from "@apidevtools/swagger-parser";
import { JobNotPublishedException } from "@jsisques/ddd-kit/application";
import type { INestApplication } from "@nestjs/common";
import type { OpenAPIObject } from "@nestjs/swagger";
import { Ajv } from "ajv";
import addFormats from "ajv-formats";
import request, { type Response } from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  type INoteReportQueuePort,
  NOTE_REPORT_QUEUE_PORT_TOKEN,
} from "../src/contexts/note-reports/application/ports/note-report-queue/note-report-queue.port";
import { NOTE_READ_REPOSITORY_TOKEN } from "../src/contexts/notes/domain/repositories/note-read/note-read.repository";
import { REDIRECT_URI, testProvider } from "./fake-provider";
import { signedIn, startApp } from "./start-app";

// setup:if notes&rest
// `core.module.ts` reads it when it is imported.
const LIMIT = vi.hoisted(() => Number((process.env["RATE_LIMIT"] = "50")));
// setup:end

const file = path.resolve(__dirname, "../openapi.json");

// setup:if notes&rest|web
/** Rejects also the fields that the document does not have. */
function closeObjects(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(closeObjects);
  if (typeof schema !== "object" || schema === null) return schema;
  const closed = Object.fromEntries(
    Object.entries(schema).map(([key, value]) => [key, closeObjects(value)]),
  );
  return "properties" in schema && typeof schema.properties === "object"
    ? { ...closed, additionalProperties: false }
    : closed;
}
// setup:end

describe("OpenAPI document (e2e)", () => {
  // setup:if notes&rest|web
  const ajv = new Ajv({ allErrors: true });
  addFormats.default(ajv);
  let app: INestApplication;
  let document: OpenAPIObject;
  let user: Awaited<ReturnType<typeof signedIn>>;
  const http = () => user;

  function expectDocumented(
    response: Response,
    method: "get" | "post" | "patch" | "delete",
    route: string,
    status: number,
  ): void {
    expect(response.status).toBe(status);
    const documented = document.paths[route]?.[method]?.responses[status];
    const type = response.headers["content-type"]?.split(";")[0] ?? "";
    const schema =
      documented && "content" in documented
        ? documented.content?.[type]?.schema
        : undefined;
    expect(schema, `${method} ${route} ${status} ${type}`).toBeDefined();
    ajv.validate(closeObjects(schema) as object, response.body);
    expect(ajv.errors).toBeNull();
  }

  beforeAll(async () => {
    document = (await SwaggerParser.dereference(file)) as OpenAPIObject;
    app = await startApp();
    user = await signedIn(app);
  });

  afterAll(async () => {
    vi.restoreAllMocks();
    await app.close();
  });
  // setup:end

  it("is valid", async () => {
    await expect(SwaggerParser.validate(file)).resolves.toBeDefined();
  });

  // setup:if notes&rest
  it("describes the creation of a note and its errors", async () => {
    const create = (body: object) => http().post("/v1/notes").send(body);

    expectDocumented(
      await create({ title: "openapi", content: "" }),
      "post",
      "/v1/notes",
      201,
    );
    expectDocumented(await create({ title: "" }), "post", "/v1/notes", 400);
  });

  it("describes the update and the delete of a note and their errors", async () => {
    const route = "/v1/notes/{id}";
    const created = await http()
      .post("/v1/notes")
      .send({ title: "openapi", content: "" });
    const url = `/v1/notes/${created.body.id}`;
    const unknown = "/v1/notes/019a0000-0000-7000-8000-000000000000";

    expectDocumented(
      await http().patch(url).send({ title: "other" }),
      "patch",
      route,
      200,
    );
    expectDocumented(
      await http().patch(url).send({ title: "" }),
      "patch",
      route,
      400,
    );
    expectDocumented(await http().patch(unknown).send({}), "patch", route, 404);
    expect(document.paths[route]?.patch?.responses).toHaveProperty("409");
    expect(document.paths[route]?.delete?.responses).toHaveProperty("409");
    expectDocumented(await http().delete(unknown), "delete", route, 404);
    expectDocumented(
      await http().delete("/v1/notes/nope"),
      "delete",
      route,
      400,
    );
    expect(document.paths[route]?.delete?.responses).toHaveProperty("204");
    await http().delete(url).expect(204);
  });

  // The api reads the body before it knows the endpoint.
  it.each([
    "/v1/notes",
    "/v1/notes/reports", // setup:if jobs
  ])("describes the errors of a body that %s cannot read", async (route) => {
    const send = (body: string, type = "application/json") =>
      http().post(route).set("content-type", type).send(body);

    expectDocumented(await send("{"), "post", route, 400);
    expectDocumented(
      await send(JSON.stringify({ title: "a".repeat(200_000) })),
      "post",
      route,
      413,
    );
    expectDocumented(
      await send("{}", "application/json; charset=foo"),
      "post",
      route,
      415,
    );
  });

  it("describes the list of notes and its errors", async () => {
    // The document says that `in` repeats the parameter for each value.
    const titles = ["a", "b"].map((title) => `openapi-${Date.now()} ${title}`);
    for (const title of titles) {
      await http().post("/v1/notes").send({ title, content: "" }).expect(201);
    }
    const query = new URLSearchParams(
      titles.map((title) => ["filter[title][in]", title]),
    );
    const found = await http().get(`/v1/notes?${query}`);
    expect(found.body.items).toHaveLength(2);
    expectDocumented(found, "get", "/v1/notes", 200);
    expectDocumented(
      await http().get("/v1/notes?filter[createdAt][gt]=yesterday"),
      "get",
      "/v1/notes",
      400,
    );

    vi.spyOn(
      app.get(NOTE_READ_REPOSITORY_TOKEN, { strict: false }),
      "findByCriteria",
    ).mockRejectedValueOnce(new Error("fails"));
    expectDocumented(await http().get("/v1/notes"), "get", "/v1/notes", 500);
  });

  it("lists parameters that the api accepts", async () => {
    const query = new URLSearchParams();
    for (const parameter of document.paths["/v1/notes"]?.get?.parameters ??
      []) {
      if (!("name" in parameter)) continue;
      const { name, schema } = parameter;
      if (name.startsWith("filter[createdAt]")) query.set(name, "2000-01-01");
      else if (name.startsWith("filter[")) query.set(name, "a");
      else if (name === "sort" && schema && "items" in schema) {
        const { items } = schema;
        if (items && "enum" in items) {
          // The api rejects a field that is given twice.
          query.set(
            name,
            (items.enum ?? []).filter((field) => field.startsWith("-")).join(),
          );
        }
      } else if (schema && "default" in schema) {
        query.set(name, String(schema.default));
      }
    }
    expect([...query.keys()]).toEqual(
      expect.arrayContaining([
        "filter[title][contains]",
        "filter[createdAt][gte]",
        "sort",
        "page",
        "pageSize",
      ]),
    );

    await http().get(`/v1/notes?${query}`).expect(200);
  });
  // setup:end

  // setup:if web
  it("describes the session and its errors", async () => {
    const provider = await testProvider();
    const post = (endpoint: string) =>
      http()
        .post(`/v1/auth/${endpoint}`)
        .set("origin", new URL(REDIRECT_URI).origin);
    const route = (endpoint: string) => `/v1/auth/${endpoint}`;
    const refresh = () => post("refresh").set("cookie", "auth_refresh=openapi");

    const started = await post("authorization");
    expectDocumented(started, "post", route("authorization"), 200);
    const cookie = String(started.headers["set-cookie"]).split(";")[0]!;
    const { url } = started.body as { url: string };
    const signedInWith = await post("sign-in")
      .set("cookie", cookie)
      .send({
        code: provider.authorize(url),
        state: new URL(url).searchParams.get("state"),
      });
    expectDocumented(signedInWith, "post", route("sign-in"), 200);
    expectDocumented(await post("sign-in"), "post", route("sign-in"), 400);
    expectDocumented(await refresh(), "post", route("refresh"), 401);
    expectDocumented(
      await http().post("/v1/auth/refresh"),
      "post",
      route("refresh"),
      403,
    );
    provider.down = true;
    expectDocumented(await refresh(), "post", route("refresh"), 503);
    provider.down = false;
    provider.refreshTokens.add("openapi");
    expectDocumented(await refresh(), "post", route("refresh"), 200);
    expect(document.paths[route("sign-out")]?.post?.responses).toHaveProperty(
      "204",
    );
    await post("sign-out").expect(204);
  });
  // setup:end

  // setup:if notes&rest
  it("describes the errors of who has no token or permission", async () => {
    const anonymous = () => request(app.getHttpServer());
    const reader = await signedIn(app, { scope: "" });

    for (const [method, route] of [
      ["get", "/v1/notes"],
      ["post", "/v1/notes"],
      ["patch", "/v1/notes/{id}"],
      ["delete", "/v1/notes/{id}"],
      ["post", "/v1/notes/reports"], // setup:if jobs
    ] as const) {
      expectDocumented(await anonymous()[method](route), method, route, 401);
      expectDocumented(await reader[method](route), method, route, 403);
      expect(document.paths[route]?.[method]?.security).toEqual([
        { bearer: [] },
      ]);
    }
  });
  // setup:end

  // setup:if jobs
  it("describes the request of a report and its errors", async () => {
    const enqueue = vi.spyOn(
      app.get<INoteReportQueuePort>(NOTE_REPORT_QUEUE_PORT_TOKEN, {
        strict: false,
      }),
      "enqueue",
    );
    const report = () => http().post("/v1/notes/reports");

    enqueue.mockResolvedValueOnce();
    expectDocumented(await report(), "post", "/v1/notes/reports", 202);
    enqueue.mockRejectedValueOnce(new JobNotPublishedException("note-report"));
    expectDocumented(await report(), "post", "/v1/notes/reports", 503);
  });
  // setup:end

  // setup:if notes&rest
  // Last: the other tests would get 429 too.
  it("describes the answer over the rate limit", async () => {
    for (let sent = 0; sent < LIMIT; sent++) await http().get("/v1/notes");

    expectDocumented(await http().get("/v1/notes"), "get", "/v1/notes", 429);
  });
  // setup:end
});
