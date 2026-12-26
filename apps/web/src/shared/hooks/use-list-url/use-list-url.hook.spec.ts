import { act, renderHook } from "@testing-library/react";
import { createElement, type ReactNode } from "react";
import { useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { useListUrl } from "./use-list-url.hook";

function wrapper({ children }: { children: ReactNode }) {
  return createElement(TestProviders, { url: "/?page=2", children });
}

describe("useListUrl", () => {
  it("reads and writes the query string of the router", async () => {
    const { result } = renderHook(
      () => ({ url: useListUrl(), location: useLocation() }),
      { wrapper },
    );
    expect(result.current.url.queryString).toBe("?page=2");

    await act(async () =>
      result.current.url.setQueryString("page=3", { replace: true }),
    );

    expect(result.current.location.search).toBe("?page=3");
  });
});
