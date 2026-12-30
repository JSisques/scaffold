import { act, renderHook } from "@testing-library/react";
import { useQueryClient } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { fakeNoteClients } from "@/core/testing/fake-note-clients";
import { TestProviders } from "@/core/testing/test-providers";
import { useNoteUpdate } from "./use-note-update.hook";

describe("useNoteUpdate", () => {
  it("sends the update and invalidates the lists of notes", async () => {
    const update = vi.fn().mockResolvedValue({ id: "1" });
    const dependencies = fakeNoteClients({ update });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(TestProviders, { dependencies, children });
    const { result } = renderHook(
      () => ({ note: useNoteUpdate(), client: useQueryClient() }),
      { wrapper },
    );
    const invalidate = vi.spyOn(result.current.client, "invalidateQueries");

    await act(() => result.current.note.mutateAsync({ id: "1", title: "Bye" }));

    expect(update.mock.calls).toStrictEqual([[{ id: "1", title: "Bye" }]]);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ["notes"] });
  });
});
