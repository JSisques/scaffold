import { beforeEach, describe, expect, it } from "vitest";
import {
  Criteria,
  InvalidFilterFieldException,
  PaginatedResult,
} from "@jsisques/ddd-kit/domain";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import { InvalidPageSizeException } from "@/contexts/notes/domain/exceptions/invalid-page-size/invalid-page-size.exception";
import { FindNotesHandler } from "./find-notes.handler";
import { FindNotesQuery } from "./find-notes.query";

describe("FindNotesHandler", () => {
  const asked: Criteria[] = [];
  const page = new PaginatedResult<NoteViewModel>([], 0, 1, 20);
  const handler = new FindNotesHandler({
    findById: async () => null,
    findByCriteria: async (criteria) => {
      asked.push(criteria);
      return page;
    },
  });
  const find = (criteria: Criteria) =>
    handler.execute(new FindNotesQuery({ criteria }));

  beforeEach(() => {
    asked.length = 0;
  });

  it("paginates by 20 when the criteria has no pagination", async () => {
    await expect(find(new Criteria())).resolves.toBe(page);
    expect(asked[0]!.pagination).toEqual({ page: 1, pageSize: 20 });
  });

  it("keeps a page size of up to 100", async () => {
    await find(new Criteria({ pagination: { page: 2, pageSize: 100 } }));

    expect(asked[0]!.pagination).toEqual({ page: 2, pageSize: 100 });
  });

  it("rejects a larger page size", async () => {
    await expect(
      find(new Criteria({ pagination: { page: 1, pageSize: 101 } })),
    ).rejects.toThrow(InvalidPageSizeException);
    expect(asked).toEqual([]);
  });

  it.each([
    new Criteria({
      filters: [{ field: "content", operator: "eq", value: "a" }],
    }),
    new Criteria({
      filters: [{ field: "title", operator: "gt", value: "a" }],
    }),
    new Criteria({
      filters: [{ field: "createdAt", operator: "contains", value: "2" }],
    }),
    new Criteria({ sorts: [{ field: "version", direction: "asc" }] }),
  ])("rejects fields and operators that are not allowed", async (criteria) => {
    await expect(find(criteria)).rejects.toThrow(InvalidFilterFieldException);
    expect(asked).toEqual([]);
  });
});
