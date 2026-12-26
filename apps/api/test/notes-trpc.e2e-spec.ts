// Needs the migrations applied. Uses the real tRPC client, and compares its
// answers with those of REST.
import type { ILogger } from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import type { INestApplication } from "@nestjs/common";
import {
  createTRPCClient,
  httpBatchLink,
  httpSubscriptionLink,
  splitLink,
  TRPCClientError,
} from "@trpc/client";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AppRouter } from "../src/app-router.constants";
import { NOTE_READ_REPOSITORY_TOKEN } from "../src/contexts/notes/domain/repositories/note-read/note-read.repository";
import type { NoteReadMikroOrmRepository } from "../src/contexts/notes/infrastructure/persistence/mikro-orm/repositories/note-read-mikro-orm/note-read-mikro-orm.repository";
import { NoteRouter } from "../src/contexts/notes/transport/trpc/routers/note/note.router";
import { startApp } from "./start-app";

const run = `trpc-${Date.now()}`;

describe("Notes over tRPC (e2e)", () => {
  let app: INestApplication;
  let url: string;
  let client: ReturnType<typeof createTRPCClient<AppRouter>>;
  const http = () => request(app.getHttpServer());

  beforeAll(async () => {
    app = await startApp();
    url = `${await app.getUrl()}/trpc`.replace("[::1]", "localhost");
    client = createTRPCClient<AppRouter>({
      links: [
        splitLink({
          condition: (operation) => operation.type === "subscription",
          true: httpSubscriptionLink({ url }),
          // No `maxItems`, so a test can send a batch over the limit.
          false: httpBatchLink({ url }),
        }),
      ],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const problemOf = async (call: Promise<unknown>) => {
    const error = await call.then(
      () => undefined,
      (thrown: unknown) => thrown,
    );
    expect(error).toBeInstanceOf(TRPCClientError);
    return (error as TRPCClientError<AppRouter>).data!.problem;
  };
  const total = async (title: string) =>
    (await http().get(`/notes?filter[title][contains]=${title}`)).body.total;

  it("creates notes and finds them as REST does", async () => {
    for (const title of ["b", "a", "c"]) {
      await expect(
        client.notes.create.mutate({
          title: `${run} ${title}`,
          content: "content",
        }),
      ).resolves.toEqual({ id: expect.any(String) });
    }

    const found = await client.notes.findByCriteria.query({
      filters: [
        { field: "title", operator: "contains", value: run },
        { field: "createdAt", operator: "gt", value: "2000-01-01" },
      ],
      sorts: [{ field: "title", direction: "asc" }],
      pagination: { page: 2, pageSize: 2 },
    });
    const rest = await http()
      .get(
        `/notes?filter[title][contains]=${run}&filter[createdAt][gt]=2000-01-01&sort=title&page=2&pageSize=2`,
      )
      .expect(200);

    expect(found).toEqual(rest.body);
    expect(found).toMatchObject({
      items: [{ title: `${run} c`, content: "content", version: 1 }],
      total: 3,
      page: 2,
      pageSize: 2,
    });
  });

  it("ignores a field that the note does not have, as REST does", async () => {
    const input = { title: `${run} extra`, content: "", other: 1 };

    await http().post("/notes").send(input).expect(201);
    await expect(client.notes.create.mutate(input)).resolves.toEqual({
      id: expect.any(String),
    });
  });

  it.each([
    [{ title: "", content: "" }, "INVALID_STRING"],
    [{ title: "a".repeat(121), content: "" }, "INVALID_STRING"],
    [{ title: "a\0b", content: "" }, "INVALID_STRING"],
    [{ title: "a", content: "a\0b" }, "INVALID_STRING"],
    [{ title: "a" }, "INVALID_REQUEST"],
  ])("answers the problem of REST to the input %j", async (input, code) => {
    const rest = await http().post("/notes").send(input).expect(400);
    const problem = await problemOf(client.notes.create.mutate(input as never));

    expect(problem).toMatchObject({ status: 400, code });
    expect(problem).toEqual({
      status: rest.body.status,
      code: rest.body.code,
      ...(rest.body.errors ? { errors: rest.body.errors } : {}),
    });
  });

  // The input is an object and not a query string, so each problem names its
  // place in it. The codes and statuses are the same.
  it.each([
    [
      "filter[content][eq]=a",
      { filters: [{ field: "content", operator: "eq", value: "a" }] },
    ],
    [
      "filter[createdAt][gt]=yesterday",
      {
        filters: [{ field: "createdAt", operator: "gt", value: "yesterday" }],
      },
    ],
    ["sort=version", { sorts: [{ field: "version", direction: "asc" }] }],
    ["page=0", { pagination: { page: 0 } }],
    ["pageSize=101", { pagination: { pageSize: 101 } }],
  ] as const)("answers the code of REST to %s", async (query, input) => {
    const rest = await http().get(`/notes?${query}`).expect(400);
    const problem = await problemOf(
      client.notes.findByCriteria.query(input as never),
    );

    expect(problem).toMatchObject({
      status: 400,
      code: rest.body.code,
    });
    expect(problem.errors).toHaveLength(rest.body.errors.length);
  });

  it.each([
    ["{", 400],
    [JSON.stringify({ title: "a".repeat(200_000) }), 413],
  ])(
    "answers a body it cannot read (%#) with %i, as REST",
    async (body, status) => {
      const send = (path: string) =>
        http()
          .post(path)
          .set("content-type", "application/json")
          .send(body)
          .expect(status);

      const rest = await send("/notes");
      const trpc = await send("/trpc/notes.create");

      expect(trpc.headers["content-type"]).toBe(rest.headers["content-type"]);
      expect(trpc.body).toMatchObject({ status, code: rest.body.code });
    },
  );

  it("hides and logs an internal error", async () => {
    const log = vi
      .spyOn(app.get<ILogger>(LOGGER), "log")
      .mockImplementation(() => undefined);
    const repository = app.get<NoteReadMikroOrmRepository>(
      NOTE_READ_REPOSITORY_TOKEN,
      { strict: false },
    );
    vi.spyOn(repository, "findByCriteria").mockRejectedValue(
      new Error("password=secret"),
    );

    const rest = await http().get("/notes").expect(500);
    const error = await client.notes.findByCriteria
      .query({})
      .catch((thrown: unknown) => thrown as TRPCClientError<AppRouter>);

    expect(error).toMatchObject({
      data: { problem: { status: 500, code: rest.body.code } },
    });
    expect(
      JSON.stringify((error as TRPCClientError<AppRouter>).shape),
    ).not.toContain("secret");
    expect(log).toHaveBeenCalledWith(
      "error",
      "tRPC call failed",
      expect.objectContaining({ path: "notes.findByCriteria", status: 500 }),
    );
    vi.restoreAllMocks();
  });

  it("runs a batch at the limit", async () => {
    const title = `${run}-batch`;

    await Promise.all(
      Array.from({ length: 10 }, () =>
        client.notes.create.mutate({ title, content: "" }),
      ),
    );

    expect(await total(title)).toBe(10);
  });

  it("runs nothing of a batch over the limit", async () => {
    const title = `${run}-over`;

    const results = await Promise.allSettled(
      Array.from({ length: 11 }, () =>
        client.notes.create.mutate({ title, content: "" }),
      ),
    );

    expect(results).toEqual(
      Array.from({ length: 11 }, () =>
        expect.objectContaining({
          status: "rejected",
          reason: expect.objectContaining({
            data: expect.objectContaining({ httpStatus: 400 }),
          }),
        }),
      ),
    );
    expect(await total(title)).toBe(0);
  });

  it("sends the notes created with any transport, until the client leaves", async () => {
    const events = app.get(NoteRouter, { strict: false })["events"];
    const received: unknown[] = [];
    const subscription = client.notes.created.subscribe(undefined, {
      onData: (note) => received.push(note),
    });
    await vi.waitFor(() => expect(events.listenerCount("created")).toBe(1));
    const title = `${run}-created`;

    await http().post("/notes").send({ title, content: "" }).expect(201);
    await http()
      .post("/graphql")
      .send({
        query: `mutation { createNote(input: { title: "${title}", content: "" }) { id } }`,
      })
      .expect(200);
    await client.notes.create.mutate({ title, content: "" });

    await vi.waitFor(() => expect(received).toHaveLength(3));
    const found = await http().get(
      `/notes?filter[title][eq]=${title}&sort=createdAt`,
    );
    expect(received).toEqual(found.body.items);

    subscription.unsubscribe();
    await vi.waitFor(() => expect(events.listenerCount("created")).toBe(0));
  });
});
