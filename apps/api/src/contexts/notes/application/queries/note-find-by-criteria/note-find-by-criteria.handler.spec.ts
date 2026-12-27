import { beforeEach, describe, expect, it } from "vitest";
import {
  Criteria,
  type IFilter,
  InvalidFilterFieldException,
  PaginatedResult,
} from "@jsisques/ddd-kit/domain";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import { NoteFindByCriteriaHandler } from "./note-find-by-criteria.handler";
import { NoteFindByCriteriaQuery } from "./note-find-by-criteria.query";

describe("NoteFindByCriteriaHandler", () => {
  const asked: Criteria[] = [];
  const page = new PaginatedResult<NoteViewModel>([], 0, 1, 20);
  const handler = new NoteFindByCriteriaHandler({
    findById: async () => null,
    findByCriteria: async (criteria) => {
      asked.push(criteria);
      return page;
    },
  });
  const find = (criteria: Criteria) =>
    handler.execute(new NoteFindByCriteriaQuery({ criteria }));

  beforeEach(() => {
    asked.length = 0;
  });

  it("paginates by 20 when the criteria has no pagination", async () => {
    await expect(find(new Criteria())).resolves.toBe(page);
    expect(asked[0]!.pagination).toEqual({ page: 1, pageSize: 20 });
  });

  it("keeps the page of the criteria", async () => {
    await find(new Criteria({ pagination: { page: 2, pageSize: 100 } }));

    expect(asked[0]!.pagination).toEqual({ page: 2, pageSize: 100 });
  });

  it.each([
    ["title", ["eq", "neq", "in", "contains"]],
    ["createdAt", ["eq", "neq", "gt", "gte", "lt", "lte"]],
  ] as const)("accepts %s with %j", async (field, operators) => {
    const filters = operators.map(
      (operator) =>
        ({
          field,
          operator,
          value: operator === "in" ? ["a"] : "a",
        }) as IFilter,
    );

    await find(new Criteria({ filters }));

    expect(asked[0]!.filters).toEqual(filters);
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
