import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import { NoteTable } from "./note-table.component";

const note = new NoteViewModel({
  id: "1",
  title: "Hello",
  content: "World",
  createdAt: new Date(2026, 0, 2),
  version: 1,
});

describe("NoteTable", () => {
  it("shows the notes and sorts by their columns", async () => {
    const list = {
      requestedCriteria: { filters: [], sorts: [], pagination: null },
      setSorts: vi.fn(),
    };
    render(<NoteTable notes={[note]} list={list as never} />);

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
