import type { IHttpClient } from "@jsisques/react-kit/http";
import { renderHook, waitFor } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { useNoteList } from "./use-note-list.hook";

describe("useNoteList", () => {
  it("loads the page that the URL asks for", async () => {
    const get = vi
      .fn()
      .mockResolvedValue({ items: [], total: 0, page: 2, pageSize: 20 });
    const http = { get } as unknown as IHttpClient;
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(TestProviders, {
        dependencies: { http },
        url: "/?sort=title&page=2",
        children,
      });

    const { result } = renderHook(useNoteList, { wrapper });
    await waitFor(() => expect(result.current.query.data?.page).toBe(2));

    const [url, { signal }] = get.mock.calls[0]!;
    expect(url).toBe("/notes?sort=title&page=2&pageSize=20");
    expect(signal).toBeInstanceOf(AbortSignal);
  });
});
