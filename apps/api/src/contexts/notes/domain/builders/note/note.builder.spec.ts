import { describe, expect, it } from "vitest";
import {
  DateValueObject,
  FieldIsRequiredException,
} from "@jsisques/ddd-kit/domain";
import { NoteContent } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteId } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { NoteTitle } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import { NoteBuilder } from "./note.builder";

const id = new NoteId({ value: "01890a5d-ac96-774b-bcce-b302099a8057" });
const title = new NoteTitle({ value: "title" });
const content = new NoteContent({ value: "content" });
const createdAt = new DateValueObject(new Date("2026-01-02T03:04:05.000Z"));

describe("NoteBuilder", () => {
  it("builds a stored note with its id and version, and no event", () => {
    const note = new NoteBuilder()
      .withId(id)
      .withTitle(title)
      .withContent(content)
      .withCreatedAt(createdAt)
      .withVersion(3)
      .build();

    expect(note).toMatchObject({ id, title, content, createdAt, version: 3 });
    expect(note.peekDomainEvents()).toEqual([]);
  });

  it("gives a new note its own id and version 0", () => {
    const build = () =>
      new NoteBuilder()
        .withTitle(title)
        .withContent(content)
        .withCreatedAt(createdAt)
        .build();
    const note = build();

    expect(note.version).toBe(0);
    expect(note.id).toBeInstanceOf(NoteId);
    expect(note.id.equals(build().id)).toBe(false);
  });

  it.each([
    ["title", new NoteBuilder().withContent(content).withCreatedAt(createdAt)],
    ["content", new NoteBuilder().withTitle(title).withCreatedAt(createdAt)],
    ["createdAt", new NoteBuilder().withTitle(title).withContent(content)],
  ])("does not build a note without its %s", (field, builder) => {
    expect(() => builder.build()).toThrow(FieldIsRequiredException);
    expect(() => builder.build()).toThrow(field);
  });
});
