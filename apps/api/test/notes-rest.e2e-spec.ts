// Needs the migrations applied. Every run tags its titles, so it reads only
// its own notes and deletes nothing.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { ILogger } from "@jsisques/ddd-kit/application";
import { generateUuidV7 } from "@jsisques/ddd-kit/domain";
import type { InMemoryEventBus } from "@jsisques/ddd-kit/infrastructure";
import { EVENT_BUS } from "@jsisques/nestjs-kit/cqrs";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import { MikroORM } from "@mikro-orm/core";
import type { INestApplication } from "@nestjs/common";
import { NOTE_WRITE_REPOSITORY_TOKEN } from "../src/contexts/notes/domain/repositories/note-write/note-write.repository";
import { NoteDeletedEvent } from "../src/contexts/notes/domain/events/note-deleted/note-deleted.event";
import { NoteUpdatedEvent } from "../src/contexts/notes/domain/events/note-updated/note-updated.event";
import type { NoteWriteMikroOrmRepository } from "../src/contexts/notes/infrastructure/persistence/mikro-orm/repositories/note-write-mikro-orm/note-write-mikro-orm.repository";
import { NOTE_READ_REPOSITORY_TOKEN } from "../src/contexts/notes/domain/repositories/note-read/note-read.repository";
import type { NoteReadMikroOrmRepository } from "../src/contexts/notes/infrastructure/persistence/mikro-orm/repositories/note-read-mikro-orm/note-read-mikro-orm.repository";
import { signedIn, startApp } from "./start-app";

const run = `rest-${Date.now()}`;
// Not part of `run`: the list tests count the notes that contain it.
const changes = `changes-${Date.now()}`;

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

  const createNote = async (title: string): Promise<string> => {
    const { body } = await http()
      .post("/v1/notes")
      .send({ title, content: "content" })
      .expect(201);
    return body.id;
  };
  const rows = (id: string): Promise<Record<string, unknown>[]> =>
    app
      .get(MikroORM)
      .em.getConnection()
      .execute<Record<string, unknown>[]>(
        "select title, content, version from note where id = ?",
        [id],
      );

  it("updates only the field that it receives", async () => {
    const id = await createNote(`${changes} title`);

    const updated = await http()
      .patch(`/v1/notes/${id}`)
      .send({ title: `${changes} other` })
      .expect(200);

    expect(updated.body).toEqual({ id });
    await expect(rows(id)).resolves.toEqual([
      { title: `${changes} other`, content: "content", version: 2 },
    ]);

    await http().patch(`/v1/notes/${id}`).send({ content: "" }).expect(200);

    await expect(rows(id)).resolves.toEqual([
      { title: `${changes} other`, content: "", version: 3 },
    ]);
  });

  it("deletes a note", async () => {
    const id = await createNote(`${changes} gone`);

    const deleted = await http().delete(`/v1/notes/${id}`).expect(204);

    expect(deleted.text).toBe("");
    const found = await http()
      .get(`/v1/notes?filter[title][eq]=${changes}%20gone`)
      .expect(200);
    expect(found.body.total).toBe(0);
    await expect(rows(id)).resolves.toEqual([]);
  });

  it.each(["patch", "delete"] as const)(
    "answers 404 to the %s of a note that does not exist",
    async (method) => {
      const response = await http()
        [method](`/v1/notes/${generateUuidV7()}`)
        .send({ title: changes })
        .expect(404);

      expect(response.body).toMatchObject({
        status: 404,
        code: "NOTE_NOT_FOUND",
      });
    },
  );

  it.each(["patch", "delete"] as const)(
    "answers 400 to the %s of an id that is not one",
    async (method) => {
      const response = await http()
        [method]("/v1/notes/nope")
        .send({ title: changes })
        .expect(400);

      expect(response.body).toMatchObject({
        code: "INVALID_REQUEST",
        errors: [{ pointer: "#/id" }],
      });
    },
  );

  it.each([
    [{ title: "" }, "#/title"],
    [{ title: null }, "#/title"],
    [{ content: null }, "#/content"],
    [{ title: `${changes} valid`, content: "a\0b" }, "#/content"],
  ])(
    "answers 400 to the update %j and changes nothing",
    async (body, pointer) => {
      const id = await createNote(`${changes} kept`);

      const response = await http()
        .patch(`/v1/notes/${id}`)
        .send(body)
        .expect(400);

      expect(response.body).toMatchObject({
        code: "INVALID_REQUEST",
        errors: [{ pointer }],
      });
      await expect(rows(id)).resolves.toEqual([
        { title: `${changes} kept`, content: "content", version: 1 },
      ]);
    },
  );

  it("saves one of two updates from the same version, and answers 409 to the other", async () => {
    const id = await createNote(`${changes} race`);
    const orm = app.get(MikroORM);

    // Holds the row, so both read version 1 before either of them writes.
    const { sent } = await orm.em.fork().transactional(async (em) => {
      await em
        .getConnection()
        .execute(
          "select id from note where id = ? for update",
          [id],
          "all",
          em.getTransactionContext(),
        );
      // A request is only sent when it is awaited.
      const sent = Promise.all(
        ["first", "second"].map((title) =>
          http()
            .patch(`/v1/notes/${id}`)
            .send({ title })
            .then((response) => response),
        ),
      );
      await vi.waitFor(
        async () => {
          const waiting = await orm.em
            .getConnection()
            .execute<unknown[]>(
              "select pid from pg_stat_activity where datname = current_database() and wait_event_type = 'Lock' and query ilike ?",
              [`update%note%${id}%`],
            );
          expect(waiting).toHaveLength(2);
        },
        { timeout: 10_000, interval: 50 },
      );
      // In an object: the transaction would wait for the promise itself.
      return { sent };
    });
    const responses = await sent;

    expect(responses.map(({ status }) => status).sort()).toEqual([200, 409]);
    const lost = responses.find(({ status }) => status === 409)!;
    expect(lost.body).toMatchObject({ code: "VERSION_CONFLICT" });
    const winner = responses[0]!.status === 200 ? "first" : "second";
    await expect(rows(id)).resolves.toEqual([
      { title: winner, content: "content", version: 2 },
    ]);
  }, 20_000);

  it.each([
    [NoteUpdatedEvent, "save", "patch", 200, [{ title: "after" }]],
    [NoteDeletedEvent, "delete", "delete", 204, []],
  ] as const)(
    "publishes %o only after the commit",
    async (event, operation, method, status, committed) => {
      const id = await createNote(`${changes} event`);
      const before = await rows(id);
      const published: unknown[] = [];
      // What another connection reads when the event arrives.
      app.get<InMemoryEventBus>(EVENT_BUS).subscribe(event, {
        handle: async ({ data }: InstanceType<typeof event>) => {
          if (data.id !== id) return;
          const stored = await rows(id);
          published.push(stored.map(({ title }) => ({ title })));
        },
      });
      const repository = app.get<NoteWriteMikroOrmRepository>(
        NOTE_WRITE_REPOSITORY_TOKEN,
        { strict: false },
      );
      const write = repository[operation].bind(repository);
      const spy = vi
        .spyOn(repository, operation)
        .mockImplementationOnce(async (note) => {
          await write(note);
          throw new Error("fails after the write");
        });
      vi.spyOn(app.get<ILogger>(LOGGER), "log").mockImplementation(
        () => undefined,
      );
      const send = () =>
        http()[method](`/v1/notes/${id}`).send({ title: "after" });

      await send().expect(500);

      expect(spy).toHaveBeenCalledOnce();
      expect(published).toEqual([]);
      await expect(rows(id)).resolves.toEqual(before);

      await send().expect(status);

      await vi.waitFor(() => expect(published).toEqual([committed]));
      vi.restoreAllMocks();
    },
  );
});
