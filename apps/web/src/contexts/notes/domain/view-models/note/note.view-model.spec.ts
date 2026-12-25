import { describe, expect, it } from "vitest";
import { NoteViewModel } from "./note.view-model";

describe("NoteViewModel", () => {
  it("keeps its fields", () => {
    const props = {
      id: "id",
      title: "title",
      content: "content",
      createdAt: new Date("2026-01-02T03:04:05.000Z"),
      version: 1,
    };

    expect({ ...new NoteViewModel(props) }).toEqual(props);
  });
});
