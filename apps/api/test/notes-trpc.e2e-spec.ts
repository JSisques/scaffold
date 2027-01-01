// Needs the migrations applied. Uses the real tRPC client.
import type { ILogger } from "@jsisques/ddd-kit/application";
import { generateUuidV7 } from "@jsisques/ddd-kit/domain";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import type { INestApplication } from "@nestjs/common";
import {
  createTRPCClient,
  httpBatchLink,
  httpSubscriptionLink,
  splitLink,
  TRPCClientError,
} from "@trpc/client";
import { EventSource } from "eventsource";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { AppRouter } from "../src/app-router.constants";
import { NOTE_READ_REPOSITORY_TOKEN } from "../src/contexts/notes/domain/repositories/note-read/note-read.repository";
import type { NoteReadMikroOrmRepository } from "../src/contexts/notes/infrastructure/persistence/mikro-orm/repositories/note-read-mikro-orm/note-read-mikro-orm.repository";
import { NoteRouter } from "../src/contexts/notes/transport/trpc/routers/note/note.router";
import { accessToken } from "./fake-provider";
import { startApp } from "./start-app";

const run = `trpc-${Date.now()}`;

describe("Notes over tRPC (e2e)", () => {
  let app: INestApplication;
  let url: string;
  let client: ReturnType<typeof createTRPCClient<AppRouter>>;

  beforeAll(async () => {
    app = await startApp();
    url = `${await app.getUrl()}/trpc`.replace("[::1]", "localhost");
    const authorization = `Bearer ${await accessToken()}`;
    client = createTRPCClient<AppRouter>({
      links: [
        splitLink({
          condition: (operation) => operation.type === "subscription",
          // The `EventSource` of browsers sends no headers.
          true: httpSubscriptionLink({
            url,
            EventSource,
            eventSourceOptions: {
              fetch: (input, init) =>
                fetch(input, {
                  ...init,
                  headers: { ...init.headers, authorization },
                }),
            },
          }),
          // No `maxItems`, so a test can send a batch over the limit.
          false: httpBatchLink({ url, headers: { authorization } }),
        }),
      ],
    });
  });

  afterAll(async () => {
    await app.close();
  });

  const find = (title: string) =>
    client.notes.findByCriteria.query({
      filters: [{ field: "title", operator: "contains", value: title }],
      sorts: [{ field: "title", direction: "asc" }],
    });

  it("creates a note and finds it", async () => {
    const title = `${run}-found`;
    const { id } = await client.notes.create.mutate({ title, content: "c" });

    await expect(find(title)).resolves.toEqual({
      items: [
        {
          id,
          title,
          content: "c",
          createdAt: expect.stringMatching(/^\d{4}-.*Z$/),
          version: 1,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
    });
  });

  const createNote = async (title: string) =>
    (await client.notes.create.mutate({ title, content: "content" })).id;

  it("updates only the field that it receives", async () => {
    const title = `${run}-edit`;
    const id = await createNote(title);

    await expect(
      client.notes.update.mutate({ id, content: "other" }),
    ).resolves.toEqual({ id });

    expect((await find(title)).items).toMatchObject([
      { id, title, content: "other", version: 2 },
    ]);
  });

  it("deletes a note", async () => {
    const title = `${run}-gone`;
    const id = await createNote(title);

    await expect(client.notes.delete.mutate({ id })).resolves.toEqual({ id });

    expect((await find(title)).total).toBe(0);
  });

  it.each(["update", "delete"] as const)(
    "answers NOTE_NOT_FOUND to the %s of a note that does not exist",
    async (procedure) => {
      await expect(
        client.notes[procedure].mutate({ id: generateUuidV7() }),
      ).rejects.toMatchObject({
        data: { problem: { status: 404, code: "NOTE_NOT_FOUND" } },
      });
    },
  );

  it.each([{ title: "" }, { title: null }, { content: null }])(
    "answers 400 to the update %j and changes nothing",
    async (changes) => {
      const title = `${run}-kept-${generateUuidV7()}`;
      const id = await createNote(title);

      await expect(
        client.notes.update.mutate({ id, ...(changes as object) }),
      ).rejects.toMatchObject({ data: { httpStatus: 400 } });

      expect((await find(title)).items).toMatchObject([
        { id, content: "content", version: 1 },
      ]);
    },
  );

  // PostgreSQL rejects these values.
  it.each([
    [{ field: "title", operator: "eq", value: "\0" }, "NUL_NOT_ALLOWED"],
    [{ field: "createdAt", operator: "lt", value: "0000-01-01" }, "NOT_A_DATE"],
    [
      { field: "createdAt", operator: "lt", value: "+010000-01-01" },
      "NOT_A_DATE",
    ],
  ] as const)("names the wrong filter in %j", async (filter, code) => {
    await expect(
      client.notes.findByCriteria.query({ filters: [filter] }),
    ).rejects.toMatchObject({
      data: {
        problem: {
          code: "INVALID_REQUEST",
          status: 400,
          errors: [{ parameter: "filters[0].value", code }],
        },
      },
    });
  });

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

    const error = await client.notes.findByCriteria
      .query({})
      .catch((thrown: unknown) => thrown as TRPCClientError<AppRouter>);

    expect(error).toMatchObject({
      data: { problem: { status: 500, code: "INTERNAL_ERROR" } },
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

    expect((await find(title)).total).toBe(10);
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
    expect((await find(title)).total).toBe(0);
  });

  it("sends each note created, until the client leaves", async () => {
    const events = app.get(NoteRouter, { strict: false })["events"];
    const received: unknown[] = [];
    const subscription = client.notes.created.subscribe(undefined, {
      onData: (note) => received.push(note),
    });
    await vi.waitFor(() => expect(events.listenerCount("created")).toBe(1));
    const title = `${run}-created`;

    await client.notes.create.mutate({ title: `${title} 1`, content: "" });
    await client.notes.create.mutate({ title: `${title} 2`, content: "" });

    await vi.waitFor(() => expect(received).toHaveLength(2));
    expect(received).toEqual((await find(title)).items);

    subscription.unsubscribe();
    await vi.waitFor(() => expect(events.listenerCount("created")).toBe(0));
  });

  it("stops at once with a subscription open", async () => {
    const other = await startApp();
    const events = other.get(NoteRouter, { strict: false })["events"];
    const address = `${await other.getUrl()}/trpc`.replace(
      "[::1]",
      "localhost",
    );
    const response = await fetch(`${address}/notes.created`, {
      headers: { authorization: `Bearer ${await accessToken()}` },
    });
    await vi.waitFor(() => expect(events.listenerCount("created")).toBe(1));

    // Another transport can wait 10 seconds for the open responses when it stops first.
    const start = Date.now();
    await other.close();

    expect(Date.now() - start).toBeLessThan(5_000);
    await response.text();
  }, 20_000);
});
