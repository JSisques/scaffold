import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { NoteBuilder } from "@/contexts/notes/domain/builders/note/note.builder";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import { NoteDeletedEvent } from "@/contexts/notes/domain/events/note-deleted/note-deleted.event";
import { NoteUpdatedEvent } from "@/contexts/notes/domain/events/note-updated/note-updated.event";
import { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";

const primitives = {
  id: "01890a5d-ac96-774b-bcce-b302099a8057",
  title: "title",
  content: "content",
  createdAt: "2026-01-02T03:04:05.000Z",
};

const buildNote = (version?: number) =>
  new NoteBuilder()
    .withId(new NoteIdValueObject(primitives.id))
    .withTitle(new NoteTitleValueObject(primitives.title))
    .withContent(new NoteContentValueObject(primitives.content))
    .withCreatedAt(new DateValueObject(new Date(primitives.createdAt)))
    .withVersion(version ?? 0)
    .build();
const now = new Date("2026-02-03T04:05:06.000Z");

describe("NoteAggregate", () => {
  beforeAll(() => void vi.useFakeTimers({ now }));
  afterAll(() => void vi.useRealTimers());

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
      occurredAt: now,
    });
  });

  it.each([
    [
      { title: new NoteTitleValueObject("other") },
      { ...primitives, title: "other" },
    ],
    [
      { content: new NoteContentValueObject("") },
      { ...primitives, content: "" },
    ],
    [
      {
        title: new NoteTitleValueObject("other"),
        content: new NoteContentValueObject(""),
      },
      { ...primitives, title: "other", content: "" },
    ],
  ])("changes only the fields of the update %#", (changes, data) => {
    const note = buildNote(3);
    note.update(changes);

    expect(note.toPrimitives()).toEqual(data);
    const [event, ...others] = note.peekDomainEvents();
    expect(others).toEqual([]);
    expect(event).toBeInstanceOf(NoteUpdatedEvent);
    expect(event).toMatchObject({
      data,
      aggregateId: primitives.id,
      aggregateType: "NoteAggregate",
      aggregateVersion: 4,
      occurredAt: now,
    });
  });

  it("records NoteDeletedEvent with its last data when it is deleted", () => {
    const note = buildNote(3);
    note.delete();

    const [event, ...others] = note.peekDomainEvents();
    expect(others).toEqual([]);
    expect(event).toBeInstanceOf(NoteDeletedEvent);
    expect(event).toMatchObject({
      data: primitives,
      aggregateId: primitives.id,
      aggregateType: "NoteAggregate",
      aggregateVersion: 4,
      occurredAt: now,
    });
  });

  it("gives its data as primitives", () => {
    expect(buildNote().toPrimitives()).toEqual(primitives);
  });
});
