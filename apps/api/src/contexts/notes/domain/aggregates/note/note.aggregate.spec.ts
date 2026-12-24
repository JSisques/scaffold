import { describe, expect, it } from "vitest";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import { NoteContent } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteId } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { NoteTitle } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import { Note } from "./note.aggregate";

const props = {
  id: new NoteId({ value: "01890a5d-ac96-774b-bcce-b302099a8057" }),
  title: new NoteTitle({ value: "title" }),
  content: new NoteContent({ value: "content" }),
  createdAt: new Date("2026-01-02T03:04:05.000Z"),
};

describe("Note", () => {
  it("records NoteCreatedEvent when it is created", () => {
    const note = Note.create(props);

    expect(note.version).toBe(0);
    const [event, ...others] = note.peekDomainEvents();
    expect(others).toEqual([]);
    expect(event).toBeInstanceOf(NoteCreatedEvent);
    expect(event).toMatchObject({
      title: "title",
      aggregateId: props.id.value,
      aggregateType: "Note",
      aggregateVersion: 1,
      occurredAt: props.createdAt,
    });
  });

  it("records nothing when it is reconstituted", () => {
    const note = new Note({ ...props, version: 3 });

    expect(note.version).toBe(3);
    expect(note.peekDomainEvents()).toEqual([]);
  });
});
