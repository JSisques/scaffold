import { describe, expect, it } from "vitest";
import { NoteViewModel } from "./note.view-model";

describe("NoteViewModel", () => {
  it("serializes its fields", () => {
    const props = {
      id: "id",
      title: "title",
      content: "content",
      createdAt: new Date("2026-01-02T03:04:05.000Z"),
      version: 1,
    };

    expect(JSON.parse(JSON.stringify(new NoteViewModel(props)))).toEqual({
      ...props,
      createdAt: "2026-01-02T03:04:05.000Z",
    });
  });
});
