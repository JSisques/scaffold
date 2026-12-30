// Needs the migrations applied.
import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  currentExecutionContext,
  type ILogger,
} from "@jsisques/ddd-kit/application";
import { LOGGER } from "@jsisques/nestjs-kit/logging";
import type { INestApplication } from "@nestjs/common";
import { generateUuidV7 } from "@jsisques/ddd-kit/domain";
import { NOTE_READ_REPOSITORY_TOKEN } from "../src/contexts/notes/domain/repositories/note-read/note-read.repository";
import type { NoteReadMikroOrmRepository } from "../src/contexts/notes/infrastructure/persistence/mikro-orm/repositories/note-read-mikro-orm/note-read-mikro-orm.repository";
import { signedIn, startApp } from "./start-app";

const run = `graphql-${Date.now()}`;

const NOTES = `query ($criteria: CriteriaInput) {
  notes(criteria: $criteria) {
    total page pageSize items { id title content createdAt version }
  }
}`;

describe("Notes over GraphQL (e2e)", () => {
  let app: INestApplication;
  let user: Awaited<ReturnType<typeof signedIn>>;
  const send = (query: string, variables?: object) =>
    user
      .post("/graphql")
      .set("x-correlation-id", run)
      .send({ query, variables });
  const byTitle = { field: "title", operator: "eq", value: run };
  const where = (filter: object) => ({ criteria: { filters: [filter] } });

  beforeAll(async () => {
    app = await startApp();
    user = await signedIn(app);
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("creates a note and reads it back", async () => {
    const created = await send(
      "mutation ($input: NoteCreateInput!) { createNote(input: $input) { id } }",
      { input: { title: run, content: "" } },
    );
    expect(created.body.data.createNote.id).toEqual(expect.any(String));

    const found = await send(NOTES, where(byTitle));

    expect(found.headers["x-correlation-id"]).toBe(run);
    expect(found.body.data.notes).toEqual({
      total: 1,
      page: 1,
      pageSize: 20,
      items: [
        {
          id: created.body.data.createNote.id,
          title: run,
          content: "",
          createdAt: expect.stringMatching(/^\d{4}-.*Z$/),
          version: 1,
        },
      ],
    });
  });

  it.each([
    [{ title: "a\0b", content: "" }, ["#/title"]],
    [{ title: "a", content: "a\0b" }, ["#/content"]],
    [{ title: "", content: "a\0b" }, ["#/title", "#/content"]],
  ])("names the wrong fields of the input %j", async (input, pointers) => {
    const response = await send(
      "mutation ($input: NoteCreateInput!) { createNote(input: $input) { id } }",
      { input },
    );

    expect(response.body.errors[0].extensions).toMatchObject({
      code: "INVALID_REQUEST",
      status: 400,
      errors: pointers.map((pointer) => ({ pointer, code: "INVALID_STRING" })),
    });
  });

  it.each([
    [{ field: "createdAt", operator: "gt", value: "x" }, "INVALID_REQUEST"],
    [{ field: "content", operator: "eq", value: "x" }, "INVALID_REQUEST"],
    [{ field: "title", operator: "like", value: "x" }, "BAD_USER_INPUT"],
  ])("answers an error to the filter %j", async (filter, code) => {
    const response = await send(NOTES, where(filter));

    expect(response.body.errors[0].extensions).toMatchObject({
      code,
      status: 400,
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
    const response = await send(NOTES, where(filter));

    expect(response.body.errors[0].extensions).toMatchObject({
      code: "INVALID_REQUEST",
      status: 400,
      errors: [{ parameter: "filters[0].value", code }],
    });
  });

  it("rejects a page over the maximum size", async () => {
    const response = await send(NOTES, {
      criteria: { pagination: { page: 1, pageSize: 101 } },
    });

    expect(response.body.errors[0].extensions).toMatchObject({
      code: "INVALID_REQUEST",
      status: 400,
    });
  });

  // Each alias has a complexity of 2: the root field and the one inside.
  const aliases = (count: number) =>
    `{ ${Array.from({ length: count }, (_, i) => `n${i}: notes { total }`).join(" ")} }`;

  it("runs an operation of the maximum complexity", async () => {
    const response = await send(aliases(50));

    expect(response.body.errors).toBeUndefined();
    expect(Object.keys(response.body.data)).toHaveLength(50);
  });

  it("rejects an operation over the maximum complexity before it runs", async () => {
    const repository = app.get<NoteReadMikroOrmRepository>(
      NOTE_READ_REPOSITORY_TOKEN,
      { strict: false },
    );
    const find = vi.spyOn(repository, "findByCriteria");

    const response = await send(aliases(51)).expect(400);

    expect(response.body.errors[0].extensions).toMatchObject({
      code: "QUERY_TOO_COMPLEX",
      status: 400,
    });
    expect(find).not.toHaveBeenCalled();
  });

  it("rejects an unknown field of the schema", async () => {
    const response = await send("{ notes { nope } }");

    expect(response.body.errors[0].message).toContain("nope");
    expect(response.body.errors[0].extensions.stacktrace).toBeUndefined();
  });

  it("hides and logs an internal error, inside the request context", async () => {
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

    const response = await send(NOTES);

    expect(correlationId).toBe(run);
    expect(response.body.errors[0].extensions).toEqual({
      code: "INTERNAL_ERROR",
      status: 500,
    });
    expect(response.text).not.toContain("secret");
    expect(log).toHaveBeenCalled();
  });

  const UPDATE = `mutation ($input: NoteUpdateInput!) {
    updateNote(input: $input) { id }
  }`;
  const DELETE = `mutation ($input: NoteDeleteInput!) {
    deleteNote(input: $input) { id }
  }`;
  const createNote = async (title: string): Promise<string> => {
    const { body } = await send(
      "mutation ($input: NoteCreateInput!) { createNote(input: $input) { id } }",
      { input: { title, content: "content" } },
    );
    return body.data.createNote.id;
  };
  const read = async (title: string) => {
    const { body } = await send(
      NOTES,
      where({ field: "title", operator: "eq", value: title }),
    );
    return body.data.notes.items;
  };

  it("updates only the field that it receives", async () => {
    const id = await createNote(`${run} edit`);

    const updated = await send(UPDATE, { input: { id, content: "other" } });

    expect(updated.body.data.updateNote).toEqual({ id });
    await expect(read(`${run} edit`)).resolves.toMatchObject([
      { id, content: "other", version: 2 },
    ]);
  });

  it("deletes a note", async () => {
    const id = await createNote(`${run} gone`);

    const deleted = await send(DELETE, { input: { id } });

    expect(deleted.body.data.deleteNote).toEqual({ id });
    await expect(read(`${run} gone`)).resolves.toEqual([]);
  });

  it.each([UPDATE, DELETE])(
    "answers NOTE_NOT_FOUND to a note that does not exist (%#)",
    async (mutation) => {
      const response = await send(mutation, {
        input: { id: generateUuidV7() },
      });

      expect(response.body.errors[0].extensions).toMatchObject({
        code: "NOTE_NOT_FOUND",
        status: 404,
      });
    },
  );

  it.each([
    [{ title: "" }, "#/title"],
    [{ title: null }, "#/title"],
    [{ content: null }, "#/content"],
  ])(
    "answers 400 to the update %j and changes nothing",
    async (input, pointer) => {
      const title = `${run} kept ${generateUuidV7()}`;
      const id = await createNote(title);

      const response = await send(UPDATE, { input: { id, ...input } });

      expect(response.body.errors[0].extensions).toMatchObject({
        code: "INVALID_REQUEST",
        status: 400,
        errors: [{ pointer }],
      });
      await expect(read(title)).resolves.toMatchObject([
        { id, content: "content", version: 1 },
      ]);
    },
  );
});
