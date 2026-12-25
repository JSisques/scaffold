import type { IHttpClient } from "@jsisques/react-kit/http";
import { Criteria } from "@jsisques/ddd-kit/domain";
import { describe, expect, it, vi } from "vitest";
import { NoteRestMapper } from "@/contexts/notes/infrastructure/api/rest/mappers/note-rest/note-rest.mapper";
import { NoteReadRestRepository } from "./note-read-rest.repository";

describe("NoteReadRestRepository", () => {
  it("sends the criteria as a query string, with the signal", async () => {
    const get = vi
      .fn()
      .mockResolvedValue({ items: [], total: 0, page: 2, pageSize: 20 });
    const repository = new NoteReadRestRepository(
      { get } as unknown as IHttpClient,
      new NoteRestMapper(),
    );
    const { signal } = new AbortController();

    const page = await repository.findByCriteria(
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
