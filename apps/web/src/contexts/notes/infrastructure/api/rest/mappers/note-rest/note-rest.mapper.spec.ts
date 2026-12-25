import { describe, expect, it } from "vitest";
import { NoteRestMapper } from "./note-rest.mapper";

const note = {
  id: "1",
  title: "Hello",
  content: "World",
  createdAt: "2026-01-02T03:04:05.000Z",
  version: 1,
};

describe("NoteRestMapper", () => {
  it("maps a page of notes and their dates", () => {
    const page = new NoteRestMapper().toPage({
      items: [note],
      total: 21,
      page: 2,
      pageSize: 20,
    });

    expect({ ...page.items[0] }).toEqual({
      ...note,
      createdAt: new Date(note.createdAt),
    });
    expect([page.total, page.page, page.pageSize]).toEqual([21, 2, 20]);
  });
});
