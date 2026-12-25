import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { useNoteList } from "./use-note-list.hook";

describe("useNoteList", () => {
  it("loads the page that the URL asks for", async () => {
    const execute = vi
      .fn()
      .mockResolvedValue(new PaginatedResult([], 0, 2, 20));
    const notes = { findByCriteria: { execute }, create: { execute: vi.fn() } };
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(TestProviders, {
        dependencies: { notes },
        url: "/?sort=title&page=2",
        children,
      });

    const { result } = renderHook(useNoteList, { wrapper });
    await waitFor(() => expect(result.current.query.data?.page).toBe(2));

    const [{ criteria, signal }] = execute.mock.calls[0]!;
    expect(criteria.sorts).toEqual([{ field: "title", direction: "asc" }]);
    expect(criteria.pagination).toEqual({ page: 2, pageSize: 20 });
    expect(signal).toBeInstanceOf(AbortSignal);
  });
});
