import type { IHttpClient } from "@jsisques/react-kit/http";
import { act, renderHook } from "@testing-library/react";
import { useQueryClient } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { useNoteCreate } from "./use-note-create.hook";

describe("useNoteCreate", () => {
  it("sends the note and invalidates the lists of notes", async () => {
    const post = vi.fn().mockResolvedValue({ id: "1" });
    const http = { post } as unknown as IHttpClient;
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(TestProviders, { dependencies: { http }, children });
    const { result } = renderHook(
      () => ({ create: useNoteCreate(), client: useQueryClient() }),
      { wrapper },
    );
    const invalidate = vi.spyOn(result.current.client, "invalidateQueries");

    await act(() =>
      result.current.create.mutateAsync({ title: "Hello", content: "" }),
    );

    expect(post).toHaveBeenCalledWith("/notes", {
      body: { title: "Hello", content: "" },
    });
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["notes"] });
  });
});
