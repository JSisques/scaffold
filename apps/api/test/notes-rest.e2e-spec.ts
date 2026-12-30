// Needs the migrations applied. Every run tags its titles, so it reads only
// its own notes and deletes nothing.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { ILogger } from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import type { INestApplication } from "@nestjs/common";
import { NOTE_READ_REPOSITORY_TOKEN } from "../src/contexts/notes/domain/repositories/note-read/note-read.repository";
import type { NoteReadMikroOrmRepository } from "../src/contexts/notes/infrastructure/persistence/mikro-orm/repositories/note-read-mikro-orm/note-read-mikro-orm.repository";
import { signedIn, startApp } from "./start-app";

const run = `rest-${Date.now()}`;

describe("Notes over REST (e2e)", () => {
  let app: INestApplication;
  let user: Awaited<ReturnType<typeof signedIn>>;
  const http = () => user;
  const find = (query: string) =>
    http().get(`/v1/notes?filter[title][contains]=${run}&${query}`);
  const titles = (body: { items: { title: string }[] }) =>
    body.items.map((note) => note.title.replace(`${run} `, ""));

  beforeAll(async () => {
    app = await startApp();
    user = await signedIn(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it("creates notes and reads them back", async () => {
    for (const title of ["b", "a", "c"]) {
      const created = await http()
        .post("/v1/notes")
        .send({ title: `${run} ${title}`, content: "content" })
        .expect(201);
      expect(created.body).toEqual({ id: expect.any(String) });
    }

    const response = await find("").expect(200);

    expect(response.body).toEqual({
      items: ["b", "a", "c"].map((title) => ({
        id: expect.any(String),
        title: `${run} ${title}`,
        content: "content",
        createdAt: expect.stringMatching(/^\d{4}-.*Z$/),
        version: 1,
      })),
      total: 3,
      page: 1,
      pageSize: 20,
    });
  });

  it("filters, sorts and paginates", async () => {
    const filtered = await find(
      `filter[createdAt][gt]=2000-01-01&filter[title][neq]=${run}%20c&sort=-title`,
    ).expect(200);
    expect(titles(filtered.body)).toEqual(["b", "a"]);

    const page = await find("sort=title&page=2&pageSize=2").expect(200);
    expect(page.body).toMatchObject({ total: 3, page: 2, pageSize: 2 });
    expect(titles(page.body)).toEqual(["c"]);

    const far = await find("page=1000000000000000").expect(200);
    expect(far.body.items).toEqual([]);
  });

  it.each([
    ["filter[content][eq]=a", "INVALID_REQUEST"],
    ["filter[createdAt][gt]=yesterday", "INVALID_REQUEST"],
    ["sort=version", "INVALID_REQUEST"],
    ["page=0", "INVALID_REQUEST"],
    ["pageSize=101", "INVALID_REQUEST"],
  ])("answers 400 to %s", async (query, code) => {
    const response = await http().get(`/v1/notes?${query}`).expect(400);

    expect(response.headers["content-type"]).toBe(
      "application/problem+json; charset=utf-8",
    );
    expect(response.body).toMatchObject({ status: 400, code });
  });

  // PostgreSQL rejects these values.
  it.each([
    ["filter[title][eq]", "%00", "NUL_NOT_ALLOWED"],
    ["filter[createdAt][lt]", "0000-01-01", "NOT_A_DATE"],
    ["filter[createdAt][lt]", "%2B010000-01-01", "NOT_A_DATE"],
  ])("names the wrong filter in %s=%s", async (parameter, value, code) => {
    const response = await http()
      .get(`/v1/notes?${parameter}=${value}`)
      .expect(400);

    expect(response.body).toMatchObject({
      code: "INVALID_REQUEST",
      errors: [{ parameter, code }],
    });
  });

  it.each([
    [{ title: "", content: "" }, ["#/title"]],
    [{ title: "a".repeat(121), content: "" }, ["#/title"]],
    [{ title: "a\0b", content: "" }, ["#/title"]],
    [{ title: "a", content: "a\0b" }, ["#/content"]],
    [{ title: "", content: "a\0b" }, ["#/title", "#/content"]],
  ])("names the wrong fields of the body %j", async (body, pointers) => {
    const response = await http().post("/v1/notes").send(body).expect(400);

    expect(response.body).toMatchObject({
      status: 400,
      code: "INVALID_REQUEST",
      errors: pointers.map((pointer) => ({
        pointer,
        code: "INVALID_STRING",
        detail: expect.any(String),
      })),
    });
  });

  it("names the missing field of a body", async () => {
    const response = await http()
      .post("/v1/notes")
      .send({ title: "a" })
      .expect(400);

    expect(response.body).toMatchObject({
      status: 400,
      code: "INVALID_REQUEST",
      errors: [{ pointer: "#/content", code: "invalid_type" }],
    });
  });

  it.each([
    ["{", 400],
    [JSON.stringify({ title: "a".repeat(200_000) }), 413],
  ])("answers a body it cannot read (%#) with %i", async (body, status) => {
    const response = await http()
      .post("/v1/notes")
      .set("content-type", "application/json")
      .send(body)
      .expect(status);

    expect(response.headers["content-type"]).toBe(
      "application/problem+json; charset=utf-8",
    );
    expect(response.body).toMatchObject({ status });
  });

  it("hides and logs an internal error", async () => {
    const log = vi
      .spyOn(app.get<ILogger>(LOGGER), "log")
      .mockImplementation(() => undefined);
    const repository = app.get<NoteReadMikroOrmRepository>(
      NOTE_READ_REPOSITORY_TOKEN,
      { strict: false },
    );
    vi.spyOn(repository, "findByCriteria").mockRejectedValueOnce(
      new Error("password=secret"),
    );

    const response = await http().get("/v1/notes").expect(500);

    expect(response.body).toMatchObject({ code: "INTERNAL_ERROR" });
    expect(response.text).not.toContain("secret");
    expect(log).toHaveBeenCalledWith(
      "error",
      expect.any(String),
      expect.objectContaining({ code: "INTERNAL_ERROR", status: 500 }),
    );
    vi.restoreAllMocks();
  });

  it("answers 404 without the version", async () => {
    await http().get("/notes").expect(404);
    await http().post("/notes").send({ title: run, content: "" }).expect(404);
  });

  it("echoes the correlation id", async () => {
    const response = await http()
      .get("/v1/notes")
      .set("x-correlation-id", run)
      .expect(200);

    expect(response.headers["x-correlation-id"]).toBe(run);
  });
});
