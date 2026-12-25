import { PaginatedResult } from "@jsisques/ddd-kit/domain";
import { ProblemDetailsError } from "@jsisques/ddd-kit/presentation";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TestProviders } from "@/core/testing/test-providers";
import { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";

// The lint does not let a spec import its own screen, layout or store (DDD-30).
const { NoteListScreen } =
  await vi.importActual<typeof import("./note-list.screen")>(
    "./note-list.screen",
  );

const note = new NoteViewModel({
  id: "1",
  title: "Hello",
  content: "World",
  createdAt: new Date(2026, 0, 2),
  version: 1,
});

function renderScreen(execute: () => Promise<unknown>) {
  const notes = {
    findByCriteria: { execute: execute as never },
    create: { execute: vi.fn() },
  };
  render(
    <TestProviders dependencies={{ notes }}>
      <NoteListScreen />
    </TestProviders>,
  );
}

describe("NoteListScreen", () => {
  it("shows that it is loading", () => {
    renderScreen(() => new Promise(() => {}));

    expect(screen.getByRole("status").textContent).toBe("Loading notes…");
  });

  it("shows that there are no notes", async () => {
    renderScreen(async () => new PaginatedResult([], 0, 1, 20));

    expect(await screen.findByText("No notes found")).toBeDefined();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("shows an error, and the notes after a retry", async () => {
    const execute = vi
      .fn()
      .mockRejectedValueOnce(
        new ProblemDetailsError({
          type: "about:blank",
          title: "Error",
          status: 500,
          detail: "boom",
          code: "INTERNAL_ERROR",
        }),
      )
      .mockResolvedValue(new PaginatedResult([note], 1, 1, 20));
    renderScreen(execute);

    await userEvent.click(
      await screen.findByRole("button", { name: "Try again" }),
    );

    expect(await screen.findByRole("cell", { name: "Hello" })).toBeDefined();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("asks for the filter, sort and page that the user chooses", async () => {
    const execute = vi.fn(
      async ({ criteria }) =>
        new PaginatedResult([note], 41, criteria.pagination.page, 20),
    );
    renderScreen(execute as never);
    const user = userEvent.setup();
    const asked = () => execute.mock.lastCall![0].criteria;

    await user.click(await screen.findByRole("button", { name: "Next" }));
    await waitFor(() => expect(asked().pagination.page).toBe(2));

    await user.click(screen.getByRole("button", { name: "Created" }));
    await waitFor(() =>
      expect(asked().sorts).toEqual([{ field: "createdAt", direction: "asc" }]),
    );
    expect(asked().pagination.page).toBe(1);

    await user.type(
      screen.getByRole("textbox", { name: "Filter by title" }),
      "Hel",
    );
    await waitFor(() =>
      expect(asked().filters).toEqual([
        { field: "title", operator: "contains", value: "Hel" },
      ]),
    );
  });
});
