import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { fakeNoteClients } from "@/core/testing/fake-note-clients";
import { TestProviders } from "@/core/testing/test-providers";
import { useNoteList } from "./use-note-list.hook";

describe("useNoteList", () => {
  it("loads the page that the URL asks for", async () => {
    const find = vi
      .fn()
      .mockResolvedValue({ items: [], total: 0, page: 2, pageSize: 20 });
    const dependencies = fakeNoteClients({ find });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(TestProviders, {
        dependencies,
        url: "/?sort=title&page=2",
        children,
      });

    const { result } = renderHook(useNoteList, { wrapper });
    await waitFor(() => expect(result.current.query.data?.page).toBe(2));

    const [query, signal] = find.mock.calls[0]!;
    expect(query).toBe("sort=title&page=2&pageSize=20");
    expect(signal).toBeInstanceOf(AbortSignal);
  });
});
