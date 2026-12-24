import { describe, expect, it } from "vitest";
import { NoteBuilderFactory } from "@/contexts/notes/domain/builders/note/note-builder.factory";
import { NoteMapper } from "./note.mapper";

const model = {
  id: "01890a5d-ac96-774b-bcce-b302099a8057",
  title: "title",
  content: "content",
  createdAt: new Date("2026-01-02T03:04:05.000Z"),
  version: 2,
};

describe("NoteMapper", () => {
  const mapper = new NoteMapper(new NoteBuilderFactory());

  it("goes to the domain and back without losing anything", () => {
    const note = mapper.toDomain(model);

    expect(note.peekDomainEvents()).toEqual([]);
    expect(mapper.toPersistence(note)).toEqual(model);
  });

  it("builds the view model", () => {
    expect(mapper.toViewModel(model)).toEqual(model);
  });
});
