// Needs the migrations applied. Compares the answers of tRPC with those of REST,
// so it goes away with either of them.
import type { INestApplication } from "@nestjs/common";
import { createTRPCClient, httpBatchLink, TRPCClientError } from "@trpc/client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AppRouter } from "../src/app-router.constants";
import { NoteRouter } from "../src/contexts/notes/transport/trpc/routers/note/note.router";
import { accessToken } from "./fake-provider";
import { signedIn, startApp } from "./start-app";

const run = `trpc-rest-${Date.now()}`;

describe("Notes over tRPC, as over REST (e2e)", () => {
  let app: INestApplication;
  let url: string;
  let client: ReturnType<typeof createTRPCClient<AppRouter>>;
  let user: Awaited<ReturnType<typeof signedIn>>;
  let headers: { authorization: string };
  const http = () => user;

  beforeAll(async () => {
    app = await startApp();
    user = await signedIn(app);
    headers = { authorization: `Bearer ${await accessToken()}` };
    url = `${await app.getUrl()}/trpc`.replace("[::1]", "localhost");
    client = createTRPCClient<AppRouter>({
      links: [httpBatchLink({ url, headers })],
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
        `/v1/notes?filter[title][contains]=${run}&filter[createdAt][gt]=2000-01-01&sort=title&page=2&pageSize=2`,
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

    await http().post("/v1/notes").send(input).expect(201);
    await expect(client.notes.create.mutate(input)).resolves.toEqual({
      id: expect.any(String),
    });
  });

  it.each([
    { title: "", content: "" },
    { title: "a".repeat(121), content: "" },
    { title: "a\0b", content: "" },
    { title: "a", content: "a\0b" },
    { title: "", content: "a\0b" },
    { title: "a" },
  ])("answers the problem of REST to the input %j", async (input) => {
    const rest = await http().post("/v1/notes").send(input).expect(400);
    const problem = await problemOf(client.notes.create.mutate(input as never));

    expect(problem).toMatchObject({ status: 400, code: "INVALID_REQUEST" });
    expect(problem).toEqual({
      status: rest.body.status,
      code: rest.body.code,
      errors: rest.body.errors,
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
    const rest = await http().get(`/v1/notes?${query}`).expect(400);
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

      const rest = await send("/v1/notes");
      const trpc = await send("/trpc/notes.create");

      expect(trpc.headers["content-type"]).toBe(rest.headers["content-type"]);
      expect(trpc.body).toMatchObject({ status, code: rest.body.code });
    },
  );

  it("sends to its subscribers a note created over REST", async () => {
    const events = app.get(NoteRouter, { strict: false })["events"];
    const title = `${run}-created`;
    const leave = new AbortController();
    const response = await fetch(`${url}/notes.created`, {
      signal: leave.signal,
      headers,
    });
    await vi.waitFor(() => expect(events.listenerCount("created")).toBe(1));

    await http().post("/v1/notes").send({ title, content: "" }).expect(201);

    let received = "";
    for await (const chunk of response.body!.pipeThrough(
      new TextDecoderStream(),
    )) {
      received += chunk;
      if (received.includes(title)) break;
    }
    expect(received).toContain(title);
    leave.abort();
  });
});
