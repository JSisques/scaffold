import { act, renderHook } from "@testing-library/react";
import { useQueryClient } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { fakeNoteClients } from "@/core/testing/fake-note-clients";
import { TestProviders } from "@/core/testing/test-providers";
import { useNoteDelete } from "./use-note-delete.hook";

describe("useNoteDelete", () => {
  it("sends the delete and invalidates the lists of notes", async () => {
    const remove = vi.fn().mockResolvedValue({ id: "1" });
    const dependencies = fakeNoteClients({ remove });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(TestProviders, { dependencies, children });
    const { result } = renderHook(
      () => ({ note: useNoteDelete(), client: useQueryClient() }),
      { wrapper },
    );
    const invalidate = vi.spyOn(result.current.client, "invalidateQueries");

    await act(() => result.current.note.mutateAsync({ id: "1" }));

    expect(remove.mock.calls).toStrictEqual([[{ id: "1" }]]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["notes"] });
  });
});
