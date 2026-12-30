import { toPageViewModel } from "@jsisques/ddd-kit/presentation";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NoteTable } from "./note-table.component";

const note = {
  id: "1",
  title: "Hello",
  content: "World",
  createdAt: new Date(2026, 0, 2).toISOString(),
};

describe("NoteTable", () => {
  it("offers to edit and to delete each note", () => {
    const list = {
      requestedCriteria: { filters: [], sorts: [], pagination: null },
      setSorts: vi.fn(),
      setPage: vi.fn(),
    };
    const query = {
      data: toPageViewModel({ items: [note], total: 1, page: 1, pageSize: 20 }),
      error: null,
      isFetching: false,
      isPlaceholderData: false,
      refetch: vi.fn(),
    };
    render(<NoteTable list={list as never} query={query} />);

    expect(screen.getByRole("columnheader", { name: "Actions" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Edit Hello" })).toBeDefined();
    expect(screen.getByRole("button", { name: "Delete Hello" })).toBeDefined();
  });

  it("shows the notes and sorts by their columns", async () => {
    const list = {
      requestedCriteria: { filters: [], sorts: [], pagination: null },
      setSorts: vi.fn(),
      setPage: vi.fn(),
    };
    const query = {
      data: toPageViewModel({ items: [note], total: 1, page: 1, pageSize: 20 }),
      error: null,
      isFetching: false,
      isPlaceholderData: false,
      refetch: vi.fn(),
    };
    render(<NoteTable list={list as never} query={query} />);

    expect(screen.getByRole("cell", { name: "Hello" })).toBeDefined();
    expect(screen.getByRole("cell", { name: "1/2/2026" })).toBeDefined();
    await userEvent.click(screen.getByRole("button", { name: "Title" }));
    await userEvent.click(screen.getByRole("button", { name: "Created" }));

    expect(list.setSorts.mock.calls).toEqual([
      [[{ field: "title", direction: "asc" }]],
      [[{ field: "createdAt", direction: "asc" }]],
    ]);
  });
});
