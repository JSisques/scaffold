import { Criteria } from "@jsisques/ddd-kit/domain";
import type { IHttpClient } from "@jsisques/react-kit/http";
import { afterEach, describe, expect, it, vi } from "vitest";
import { createNote, deleteNote, findNotes, updateNote } from "./note.rest";

describe("findNotes", () => {
  it("sends the criteria as a query string, with the signal", async () => {
    const get = vi
      .fn()
      .mockResolvedValue({ items: [], total: 0, page: 2, pageSize: 20 });
    const { signal } = new AbortController();

    const page = await findNotes(
      { http: { get } as unknown as IHttpClient },
      new Criteria({
        filters: [{ field: "title", operator: "contains", value: "a b" }],
        sorts: [{ field: "createdAt", direction: "desc" }],
        pagination: { page: 2, pageSize: 20 },
      }),
      signal,
    );

    expect(get).toHaveBeenCalledWith(
      "/v1/notes?filter[title][contains]=a%20b&sort=-createdAt&page=2&pageSize=20",
      { signal },
    );
    expect(page.page).toBe(2);
  });
});

describe("createNote", () => {
  it("posts the note", async () => {
    const post = vi.fn().mockResolvedValue({ id: "1" });

    const result = await createNote(
      { http: { post } as unknown as IHttpClient },
      { title: "Hello", content: "World" },
    );

    expect(post).toHaveBeenCalledWith("/v1/notes", {
      body: { title: "Hello", content: "World" },
    });
    expect(result).toEqual({ id: "1" });
  });
});

describe("updateNote", () => {
  it("patches only the fields that it gets", async () => {
    const patch = vi.fn().mockResolvedValue({ id: "1" });

    const result = await updateNote(
      { http: { patch } as unknown as IHttpClient },
      { id: "1", title: "Bye" },
    );

    expect(patch.mock.calls).toStrictEqual([
      ["/v1/notes/1", { body: { title: "Bye" } }],
    ]);
    expect(result).toEqual({ id: "1" });
  });
});

describe("deleteNote", () => {
  it("deletes the note, and answers its id as the other clients", async () => {
    // A 204 has no body.
    const remove = vi.fn().mockResolvedValue(undefined);

    const result = await deleteNote(
      { http: { delete: remove } as unknown as IHttpClient },
      { id: "1" },
    );

    expect(remove.mock.calls).toEqual([["/v1/notes/1"]]);
    expect(result).toEqual({ id: "1" });
  });
});

describe("the default client", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("calls the api under /api", async () => {
    const fetch = vi.fn<(url: string) => Promise<Response>>(async () =>
      Response.json({ items: [], total: 0, page: 1, pageSize: 20 }),
    );
    vi.stubGlobal("fetch", fetch);

    await findNotes(
      {},
      new Criteria({ pagination: { page: 1, pageSize: 20 } }),
      new AbortController().signal,
    );

    expect(fetch.mock.calls[0]![0]).toBe("/api/v1/notes?page=1&pageSize=20");
  });
});
