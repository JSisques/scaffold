import { beforeEach, describe, expect, it } from "vitest";
import { InvalidStringException } from "@jsisques/ddd-kit/domain";
import { FixedClock } from "@jsisques/ddd-kit/infrastructure";
import type { Note } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import { NoteBuilderFactory } from "@/contexts/notes/domain/builders/note/note-builder.factory";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import { CreateNoteCommand } from "./create-note.command";
import { CreateNoteHandler } from "./create-note.handler";

describe("CreateNoteHandler", () => {
  const saved: Note[] = [];
  const now = new Date("2026-01-02T03:04:05.000Z");
  const handler = new CreateNoteHandler(
    {
      save: async (note: Note) => void saved.push(note),
      findById: async () => null,
    },
    new NoteBuilderFactory(),
    new FixedClock(now),
  );

  beforeEach(() => {
    saved.length = 0;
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
    expect(saved[0]!.peekDomainEvents()).toEqual([
      expect.any(NoteCreatedEvent),
    ]);
  });

  it("saves nothing when the title is not valid", async () => {
    await expect(
      handler.execute(new CreateNoteCommand({ title: "", content: "" })),
    ).rejects.toThrow(InvalidStringException);
    expect(saved).toEqual([]);
  });
});
