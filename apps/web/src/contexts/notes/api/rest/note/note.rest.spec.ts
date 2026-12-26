import { Criteria } from "@jsisques/ddd-kit/domain";
import type { IHttpClient } from "@jsisques/react-kit/http";
import { describe, expect, it, vi } from "vitest";
import { createNote, findNotes } from "./note.rest";

describe("findNotes", () => {
  it("sends the criteria as a query string, with the signal", async () => {
    const get = vi
      .fn()
      .mockResolvedValue({ items: [], total: 0, page: 2, pageSize: 20 });
    const { signal } = new AbortController();

    const page = await findNotes(
      { get } as unknown as IHttpClient,
      new Criteria({
        filters: [{ field: "title", operator: "contains", value: "a b" }],
        sorts: [{ field: "createdAt", direction: "desc" }],
        pagination: { page: 2, pageSize: 20 },
      }),
      signal,
    );

    expect(get).toHaveBeenCalledWith(
      "/notes?filter[title][contains]=a%20b&sort=-createdAt&page=2&pageSize=20",
      { signal },
    );
    expect(page.page).toBe(2);
  });
});

describe("createNote", () => {
  it("posts the note", async () => {
    const post = vi.fn().mockResolvedValue({ id: "1" });

    const result = await createNote({ post } as unknown as IHttpClient, {
      title: "Hello",
      content: "World",
    });

    expect(post).toHaveBeenCalledWith("/notes", {
      body: { title: "Hello", content: "World" },
    });
    expect(result).toEqual({ id: "1" });
  });
});
