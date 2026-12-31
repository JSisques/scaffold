// Needs the migrations applied. Uses the real MCP SDK client.
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import {
  currentExecutionContext,
  type ILogger,
} from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import type { INestApplication } from "@nestjs/common";
import { generateUuidV7 } from "@jsisques/ddd-kit/domain";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { NOTE_READ_REPOSITORY_TOKEN } from "../src/contexts/notes/domain/repositories/note-read/note-read.repository";
import type { NoteReadMikroOrmRepository } from "../src/contexts/notes/infrastructure/persistence/mikro-orm/repositories/note-read-mikro-orm/note-read-mikro-orm.repository";
import { accessToken } from "./fake-provider";
import { startApp } from "./start-app";

const run = `mcp-${Date.now()}`;

describe("Notes over MCP (e2e)", () => {
  let app: INestApplication;
  let url: string;
  let client: Client;
  let authorization: string;

  beforeAll(async () => {
    app = await startApp();
    authorization = `Bearer ${await accessToken()}`;
    url = `${await app.getUrl()}/mcp`.replace("[::1]", "localhost");
    client = new Client({ name: "e2e", version: "1.0.0" });
    await client.connect(
      new StreamableHTTPClientTransport(new URL(url), {
        requestInit: {
          headers: { "x-correlation-id": run, authorization },
        },
      }),
    );
  });

  afterAll(async () => {
    await client.close();
    await app.close();
  });

  const call = async (name: string, args: Record<string, unknown>) => {
    const result = await client.callTool({ name, arguments: args });
    const [content] = result.content as { text: string }[];
    return { isError: result.isError, body: JSON.parse(content!.text) };
  };

  it("lists the tools", async () => {
    const { tools } = await client.listTools();

    // Other contexts have their own tools.
    expect(tools.map((tool) => tool.name)).toEqual(
      expect.arrayContaining([
        "note-create",
        "note-update",
        "note-delete",
        "note-find-by-criteria",
      ]),
    );
  });

  it("creates a note and finds it", async () => {
    const created = await call("note-create", { title: run, content: "" });
    expect(created.body).toEqual({ id: expect.any(String) });

    const found = await call("note-find-by-criteria", {
      filters: [{ field: "title", operator: "in", value: [run] }],
      sorts: [{ field: "createdAt", direction: "desc" }],
    });

    expect(found.body).toEqual({
      items: [
        {
          id: created.body.id,
          title: run,
          content: "",
          createdAt: expect.stringMatching(/^\d{4}-.*Z$/),
          version: 1,
        },
      ],
      total: 1,
      page: 1,
      pageSize: 20,
    });
  });

  const createNote = async (title: string): Promise<string> =>
    (await call("note-create", { title, content: "content" })).body.id;
  const read = async (title: string) =>
    (
      await call("note-find-by-criteria", {
        filters: [{ field: "title", operator: "eq", value: title }],
      })
    ).body.items;

  it("updates only the field that it receives", async () => {
    const id = await createNote(`${run} edit`);

    const updated = await call("note-update", { id, content: "other" });

    expect(updated.body).toEqual({ id });
    await expect(read(`${run} edit`)).resolves.toMatchObject([
      { id, content: "other", version: 2 },
    ]);
  });

  it("deletes a note", async () => {
    const id = await createNote(`${run} gone`);

    const deleted = await call("note-delete", { id });

    expect(deleted.body).toEqual({ id });
    await expect(read(`${run} gone`)).resolves.toEqual([]);
  });

  it.each(["note-update", "note-delete"])(
    "answers NOTE_NOT_FOUND to %s of a note that does not exist",
    async (name) => {
      await expect(call(name, { id: generateUuidV7() })).resolves.toMatchObject(
        { isError: true, body: { code: "NOTE_NOT_FOUND", status: 404 } },
      );
    },
  );

  it.each([{ title: "" }, { title: null }, { content: null }])(
    "answers 400 to the update %j and changes nothing",
    async (args) => {
      const title = `${run} kept ${generateUuidV7()}`;
      const id = await createNote(title);

      await expect(call("note-update", { id, ...args })).resolves.toMatchObject(
        {
          isError: true,
          body: { code: "INVALID_REQUEST", status: 400 },
        },
      );
      await expect(read(title)).resolves.toMatchObject([
        { id, content: "content", version: 1 },
      ]);
    },
  );

  it.each([
    ["note-create", { title: 1 }, "INVALID_REQUEST"],
    [
      "note-find-by-criteria",
      { pagination: { pageSize: 101 } },
      "INVALID_REQUEST",
    ],
    ["note-find-by-criteria", { pagination: { page: 0 } }, "INVALID_REQUEST"],
  ])("answers an error to %s %j", async (name, args, code) => {
    await expect(call(name, args)).resolves.toMatchObject({
      isError: true,
      body: { code, status: 400 },
    });
  });

  it.each([
    [{ title: "", content: "" }, ["#/title"]],
    [{ title: "a\0b", content: "" }, ["#/title"]],
    [{ title: "a", content: "a\0b" }, ["#/content"]],
    [{ title: "", content: "a\0b" }, ["#/title", "#/content"]],
  ])("names the wrong fields of the note %j", async (args, pointers) => {
    await expect(call("note-create", args)).resolves.toMatchObject({
      isError: true,
      body: {
        code: "INVALID_REQUEST",
        status: 400,
        errors: pointers.map((pointer) => ({
          pointer,
          code: "INVALID_STRING",
        })),
      },
    });
  });

  // PostgreSQL rejects these values.
  it.each([
    [{ field: "title", operator: "eq", value: "\0" }, "NUL_NOT_ALLOWED"],
    [{ field: "createdAt", operator: "lt", value: "0000-01-01" }, "NOT_A_DATE"],
    [
      { field: "createdAt", operator: "lt", value: "+010000-01-01" },
      "NOT_A_DATE",
    ],
  ])("names the wrong filter in %j", async (filter, code) => {
    await expect(
      call("note-find-by-criteria", { filters: [filter] }),
    ).resolves.toMatchObject({
      isError: true,
      body: {
        code: "INVALID_REQUEST",
        status: 400,
        errors: [{ parameter: "filters[0].value", code }],
      },
    });
  });

  it("runs a tool inside the request context, hiding and logging its error", async () => {
    const log = vi
      .spyOn(app.get<ILogger>(LOGGER), "log")
      .mockImplementation(() => undefined);
    let correlationId: string | undefined;
    const repository = app.get<NoteReadMikroOrmRepository>(
      NOTE_READ_REPOSITORY_TOKEN,
      { strict: false },
    );
    vi.spyOn(repository, "findByCriteria").mockImplementation(async () => {
      correlationId = currentExecutionContext()?.correlationId;
      throw new Error("password=secret");
    });

    const result = await call("note-find-by-criteria", {});

    expect(correlationId).toBe(run);
    expect(result).toMatchObject({
      isError: true,
      body: { code: "INTERNAL_ERROR", status: 500 },
    });
    expect(JSON.stringify(result)).not.toContain("secret");
    expect(log).toHaveBeenCalledWith(
      "error",
      "MCP tool failed",
      expect.objectContaining({ tool: "note-find-by-criteria" }),
    );
    vi.restoreAllMocks();
  });

  it.each([1, 2])(
    "refuses a batch of %i and runs no tool, but runs its message alone",
    async (size) => {
      const title = `${run}-batch-${size}`;
      const message = {
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: { name: "note-create", arguments: { title, content: "" } },
      };
      const post = (body: unknown) =>
        fetch(url, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            accept: "application/json, text/event-stream",
            authorization,
          },
          body: JSON.stringify(body),
        });
      const total = async () => {
        const found = await call("note-find-by-criteria", {
          filters: [{ field: "title", operator: "eq", value: title }],
        });
        return found.body.total;
      };

      const batch = await post(
        Array.from({ length: size }, (_, id) => ({ ...message, id })),
      );

      expect(batch.status).toBe(400);
      expect(await batch.json()).toMatchObject({
        status: 400,
        code: "BAD_REQUEST",
        detail: expect.stringContaining("batches are not supported"),
      });
      expect(await total()).toBe(0);

      const single = await post(message);

      expect(single.status).toBe(200);
      expect(await total()).toBe(1);
    },
  );

  it("answers 403 to an Origin that is not allowed", async () => {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        origin: "https://attacker.example",
      },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
    });

    expect(response.status).toBe(403);
    expect(await response.text()).not.toContain("note-create");
  });

  it("answers 405 to GET", async () => {
    const response = await fetch(url);

    expect(response.status).toBe(405);
    expect(response.headers.get("allow")).toBe("POST");
  });
});
