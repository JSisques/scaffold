import { describe, expect, it } from "vitest";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { NoteBuilder } from "@/contexts/notes/domain/builders/note/note.builder";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";

const primitives = {
  id: "01890a5d-ac96-774b-bcce-b302099a8057",
  title: "title",
  content: "content",
  createdAt: "2026-01-02T03:04:05.000Z",
};

const buildNote = () =>
  new NoteBuilder()
    .withId(new NoteIdValueObject(primitives.id))
    .withTitle(new NoteTitleValueObject(primitives.title))
    .withContent(new NoteContentValueObject(primitives.content))
    .withCreatedAt(new DateValueObject(new Date(primitives.createdAt)))
    .build();

describe("NoteAggregate", () => {
  it("records NoteCreatedEvent with all its data when it is created", () => {
    const note = buildNote();
    note.create();

    expect(note.version).toBe(0);
    const [event, ...others] = note.peekDomainEvents();
    expect(others).toEqual([]);
    expect(event).toBeInstanceOf(NoteCreatedEvent);
    expect(event).toMatchObject({
      data: primitives,
      aggregateId: primitives.id,
      aggregateType: "NoteAggregate",
      aggregateVersion: 1,
      occurredAt: new Date(primitives.createdAt),
    });
  });

  it("gives its data as primitives", () => {
    expect(buildNote().toPrimitives()).toEqual(primitives);
  });
});
