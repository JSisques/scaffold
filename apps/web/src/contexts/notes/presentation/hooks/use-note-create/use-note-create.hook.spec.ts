import { act, renderHook } from "@testing-library/react";
import { useQueryClient } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { useNoteCreate } from "./use-note-create.hook";

describe("useNoteCreate", () => {
  it("sends the command and invalidates the lists of notes", async () => {
    const execute = vi.fn().mockResolvedValue({ id: "1" });
    const notes = { findByCriteria: { execute: vi.fn() }, create: { execute } };
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(TestProviders, { dependencies: { notes }, children });
    const { result } = renderHook(
      () => ({ create: useNoteCreate(), client: useQueryClient() }),
      { wrapper },
    );
    const invalidate = vi.spyOn(result.current.client, "invalidateQueries");

    await act(() =>
      result.current.create.mutateAsync({ title: "Hello", content: "" }),
    );

    expect(execute.mock.calls[0]![0].title.value).toBe("Hello");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["notes"] });
  });
});
