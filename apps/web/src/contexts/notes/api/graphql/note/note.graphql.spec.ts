import { Criteria } from "@jsisques/ddd-kit/domain";
import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NOTE_CREATE_MUTATION } from "@/contexts/notes/api/graphql/mutations/note-create/note-create.graphql-mutation";
import { NOTE_DELETE_MUTATION } from "@/contexts/notes/api/graphql/mutations/note-delete/note-delete.graphql-mutation";
import { NOTE_UPDATE_MUTATION } from "@/contexts/notes/api/graphql/mutations/note-update/note-update.graphql-mutation";
import { NOTE_FIND_BY_CRITERIA_QUERY } from "@/contexts/notes/api/graphql/queries/note-find-by-criteria/note-find-by-criteria.graphql-query";
import type { IDependencies } from "@/core/dependencies/dependencies";
import {
  createNote,
  deleteNote,
  findNotes,
  type INote,
  updateNote,
} from "./note.graphql";

// Typed with the schema of the api: a field that changes there fails here.
const note: INote = {
  id: "1",
  title: "Hello",
  content: "World",
  createdAt: "2026-01-02T03:04:05.000Z",
  version: 1,
};
const page = { items: [note], total: 1, page: 2, pageSize: 20 };

const client = (graphql: unknown) =>
  ({ graphql }) as NonNullable<IDependencies["graphql"]>;

describe("findNotes", () => {
  it("sends the criteria as the variables, with the signal", async () => {
    const graphql = vi.fn().mockResolvedValue({ notes: page });
    const { signal } = new AbortController();
    const criteria = {
      filters: [
        { field: "title", operator: "contains" as const, value: "a b" },
        { field: "title", operator: "in" as const, value: ["a", "b"] },
      ],
      sorts: [{ field: "createdAt", direction: "desc" as const }],
      pagination: { page: 2, pageSize: 20 },
    };

    const result = await findNotes(
      { graphql: client(graphql) },
      new Criteria(criteria),
      signal,
    );

    expect(graphql).toHaveBeenCalledWith(NOTE_FIND_BY_CRITERIA_QUERY, {
      variables: { criteria },
      signal,
    });
    expect(result).toEqual(page);
  });
});

describe("createNote", () => {
  it("sends the note as the input", async () => {
    const graphql = vi.fn().mockResolvedValue({ createNote: { id: "1" } });

    const result = await createNote(
      { graphql: client(graphql) },
      { title: "Hello", content: "World" },
    );

    expect(graphql).toHaveBeenCalledWith(NOTE_CREATE_MUTATION, {
      variables: { input: { title: "Hello", content: "World" } },
    });
    expect(result).toEqual({ id: "1" });
  });
});

describe("updateNote", () => {
  it("sends only the fields that it gets", async () => {
    const graphql = vi.fn().mockResolvedValue({ updateNote: { id: "1" } });

    const result = await updateNote(
      { graphql: client(graphql) },
      { id: "1", title: "Bye" },
    );

    expect(graphql.mock.calls).toStrictEqual([
      [
        NOTE_UPDATE_MUTATION,
        { variables: { input: { id: "1", title: "Bye" } } },
      ],
    ]);
    expect(result).toEqual({ id: "1" });
  });
});

describe("deleteNote", () => {
  it("sends the id of the note as the input", async () => {
    const graphql = vi.fn().mockResolvedValue({ deleteNote: { id: "1" } });

    const result = await deleteNote({ graphql: client(graphql) }, { id: "1" });

    expect(graphql).toHaveBeenCalledWith(NOTE_DELETE_MUTATION, {
      variables: { input: { id: "1" } },
    });
    expect(result).toEqual({ id: "1" });
  });
});

describe("the default client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("calls the api under /api, with a date as ISO 8601", async () => {
    const fetch = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(
      async () => Response.json({ data: { notes: page } }),
    );
    vi.stubGlobal("fetch", fetch);

    const result = await findNotes(
      {},
      new Criteria({
        filters: [
          {
            field: "createdAt",
            operator: "gte",
            value: new Date("2026-01-02T03:04:05.000Z"),
          },
        ],
      }),
      new AbortController().signal,
    );

    const [url, init] = fetch.mock.calls[0]!;
    expect(url).toBe("/api/graphql");
    expect(JSON.parse(init.body as string).variables).toEqual({
      criteria: {
        filters: [
          {
            field: "createdAt",
            operator: "gte",
            value: "2026-01-02T03:04:05.000Z",
          },
        ],
        sorts: [],
      },
    });
    expect(result).toEqual(page);
  });

  it("rejects with the same error as REST", async () => {
    const issue = {
      detail: "Too long",
      pointer: "#/title",
      code: "INVALID_STRING",
    };
    // GraphQL answers 200 also to an error.
    vi.stubGlobal("fetch", async () =>
      Response.json({
        errors: [
          {
            message: "Invalid",
            extensions: {
              code: "INVALID_REQUEST",
              status: 400,
              errors: [issue],
            },
          },
        ],
        data: null,
      }),
    );

    const error = await createNote({}, { title: "Hello", content: "" }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ProblemDetailsError);
    expect(error).toMatchObject({
      code: "INVALID_REQUEST",
      status: 400,
      detail: "Invalid",
      issues: [issue],
    });
  });
});
