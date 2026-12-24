import { beforeEach, describe, expect, it } from "vitest";
import {
  type DomainEvent,
  InvalidStringException,
} from "@jsisques/ddd-kit/domain";
import { FixedClock } from "@jsisques/ddd-kit/infrastructure";
import type { NoteAggregate } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import { NoteBuilderFactory } from "@/contexts/notes/domain/builders/note/note-builder.factory";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import { NoteContent } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteTitle } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import { CreateNoteCommand } from "./create-note.command";
import { CreateNoteHandler } from "./create-note.handler";

describe("CreateNoteHandler", () => {
  const saved: NoteAggregate[] = [];
  const savedEvents: DomainEvent[] = [];
  const now = new Date("2026-01-02T03:04:05.000Z");
  const handler = new CreateNoteHandler(
    {
      save: async (note: NoteAggregate) => {
        saved.push(note);
        savedEvents.push(...note.peekDomainEvents());
      },
      findById: async () => null,
    },
    new NoteBuilderFactory(),
    new FixedClock(now),
  );

  beforeEach(() => {
    saved.length = 0;
    savedEvents.length = 0;
  });

  it("saves a new note dated by the clock and returns its id", async () => {
    const result = await handler.execute(
      new CreateNoteCommand({ title: "title", content: "content" }),
    );

    expect(saved).toHaveLength(1);
    expect(result).toEqual({ id: saved[0]!.id.value });
    expect(saved[0]!.title.value).toBe("title");
    expect(saved[0]!.content.value).toBe("content");
    expect(saved[0]!.createdAt.value).toEqual(now);
    expect(savedEvents).toEqual([expect.any(NoteCreatedEvent)]);
  });

  it("turns the input into value objects, so an invalid one has no command", () => {
    const command = new CreateNoteCommand({ title: "t", content: "c" });

    expect(command.title).toEqual(new NoteTitle({ value: "t" }));
    expect(command.content).toEqual(new NoteContent({ value: "c" }));
    expect(() => new CreateNoteCommand({ title: "", content: "" })).toThrow(
      InvalidStringException,
    );
  });
});
