import { Criteria } from "@jsisques/ddd-kit/domain";
import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { IDependencies } from "@/core/dependencies/dependencies";
import {
  createNote,
  deleteNote,
  findNotes,
  type INote,
  updateNote,
} from "./note.trpc";

// Typed with the response of the api: a field that changes there fails here.
const note: INote = {
  id: "1",
  title: "Hello",
  content: "World",
  createdAt: "2026-01-02T03:04:05.000Z",
  version: 1,
};
const page = { items: [note], total: 1, page: 2, pageSize: 20 };

const trpc = (notes: object) =>
  ({ notes }) as unknown as NonNullable<IDependencies["trpc"]>;

describe("findNotes", () => {
  it("sends the criteria as the input, with the signal", async () => {
    const query = vi.fn().mockResolvedValue(page);
    const { signal } = new AbortController();

    const result = await findNotes(
      { trpc: trpc({ findByCriteria: { query } }) },
      new Criteria({
        filters: [
          { field: "title", operator: "contains", value: "a b" },
          {
            field: "createdAt",
            operator: "gte",
            value: new Date("2026-01-02T03:04:05.000Z"),
          },
          { field: "title", operator: "in", value: ["a", 1] },
        ],
        sorts: [{ field: "createdAt", direction: "desc" }],
        pagination: { page: 2, pageSize: 20 },
      }),
      signal,
    );

    expect(query).toHaveBeenCalledWith(
      {
        filters: [
          { field: "title", operator: "contains", value: "a b" },
          {
            field: "createdAt",
            operator: "gte",
            value: "2026-01-02T03:04:05.000Z",
          },
          { field: "title", operator: "in", value: ["a", "1"] },
        ],
        sorts: [{ field: "createdAt", direction: "desc" }],
        pagination: { page: 2, pageSize: 20 },
      },
      { signal },
    );
    expect(result).toEqual(page);
  });
});

describe("createNote", () => {
  it("sends the note", async () => {
    const mutate = vi.fn().mockResolvedValue({ id: "1" });

    const result = await createNote(
      { trpc: trpc({ create: { mutate } }) },
      { title: "Hello", content: "World" },
    );

    expect(mutate).toHaveBeenCalledWith({ title: "Hello", content: "World" });
    expect(result).toEqual({ id: "1" });
  });
});

describe("updateNote", () => {
  it("sends only the fields that it gets", async () => {
    const mutate = vi.fn().mockResolvedValue({ id: "1" });

    const result = await updateNote(
      { trpc: trpc({ update: { mutate } }) },
      { id: "1", title: "Bye" },
    );

    expect(mutate.mock.calls).toStrictEqual([[{ id: "1", title: "Bye" }]]);
    expect(result).toEqual({ id: "1" });
  });
});

describe("deleteNote", () => {
  it("sends the id of the note", async () => {
    const mutate = vi.fn().mockResolvedValue({ id: "1" });

    const result = await deleteNote(
      { trpc: trpc({ delete: { mutate } }) },
      { id: "1" },
    );

    expect(mutate.mock.calls).toStrictEqual([[{ id: "1" }]]);
    expect(result).toEqual({ id: "1" });
  });
});

describe("the default client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("calls the api under /api", async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(async () =>
      Response.json([{ result: { data: page } }]),
    );
    vi.stubGlobal("fetch", fetch);

    const result = await findNotes(
      {},
      new Criteria(),
      new AbortController().signal,
    );

    expect(fetch.mock.calls[0]![0]).toMatch(
      /^\/api\/trpc\/notes\.findByCriteria\?batch=1&/,
    );
    expect(result).toEqual(page);
  });

  it("rejects with the same error as REST", async () => {
    const issue = {
      detail: "Too long",
      pointer: "#/title",
      code: "INVALID_STRING",
    };
    vi.stubGlobal("fetch", async () =>
      Response.json(
        [
          {
            error: {
              message: "Invalid",
              code: -32600,
              data: {
                problem: {
                  code: "INVALID_REQUEST",
                  status: 400,
                  errors: [issue],
                },
              },
            },
          },
        ],
        { status: 400 },
      ),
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
