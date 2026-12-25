import { Criteria, PaginatedResult } from "@jsisques/ddd-kit/domain";
import { describe, expect, it, vi } from "vitest";
import { NoteFindByCriteriaHandler } from "./note-find-by-criteria.handler";
import { NoteFindByCriteriaQuery } from "./note-find-by-criteria.query";

describe("NoteFindByCriteriaHandler", () => {
  it("returns the page of the repository, which gets the signal", async () => {
    const page = new PaginatedResult([], 0, 1, 20);
    const repository = { findByCriteria: vi.fn().mockResolvedValue(page) };
    const criteria = new Criteria();
    const { signal } = new AbortController();

    const result = await new NoteFindByCriteriaHandler(repository).execute(
      new NoteFindByCriteriaQuery({ criteria, signal }),
    );

    expect(result).toBe(page);
    expect(repository.findByCriteria).toHaveBeenCalledWith(criteria, signal);
  });
});
