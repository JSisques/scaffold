import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { FixedClock } from "@jsisques/ddd-kit/infrastructure";
import { InvalidRequestException } from "@jsisques/ddd-kit/application";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AssertNoteExistsService } from "@/contexts/notes/application/services/write/assert-note-exists/assert-note-exists.service";
import type { NoteAggregate } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import { NoteBuilder } from "@/contexts/notes/domain/builders/note/note.builder";
import { NoteUpdatedEvent } from "@/contexts/notes/domain/events/note-updated/note-updated.event";
import { NoteNotFoundException } from "@/contexts/notes/domain/exceptions/note-not-found/note-not-found.exception";
import { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import { NoteUpdateCommand } from "./note-update.command";
import { NoteUpdateHandler } from "./note-update.handler";

const id = "01890a5d-ac96-774b-bcce-b302099a8057";
const now = new Date("2026-02-03T04:05:06.000Z");

describe("NoteUpdateHandler", () => {
  let note: NoteAggregate;
  const findById = vi.fn();
  const save = vi.fn();
  const remove = vi.fn();
  const notes = { findById, save, delete: remove };
  const handler = new NoteUpdateHandler(
    new AssertNoteExistsService(notes),
    notes,
    new FixedClock(now),
  );

  beforeEach(() => {
    vi.clearAllMocks();
    note = new NoteBuilder()
      .withId(new NoteIdValueObject(id))
      .withTitle(new NoteTitleValueObject("title"))
      .withContent(new NoteContentValueObject("content"))
      .withCreatedAt(new DateValueObject(new Date(0)))
      .withVersion(1)
      .build();
    findById.mockResolvedValue(note);
  });

  it("saves the note with only the fields that it receives changed", async () => {
    await expect(
      handler.execute(new NoteUpdateCommand({ id, title: "other" })),
    ).resolves.toEqual({ id });

    expect(findById).toHaveBeenCalledWith(new NoteIdValueObject(id));
    expect(save).toHaveBeenCalledExactlyOnceWith(note);
    expect(note.toPrimitives()).toMatchObject({
      title: "other",
      content: "content",
    });
    expect(note.peekDomainEvents()).toEqual([expect.any(NoteUpdatedEvent)]);
    expect(note.peekDomainEvents()[0]!.occurredAt).toEqual(now);
  });

  it("saves nothing if the note does not exist", async () => {
    findById.mockResolvedValue(null);

    await expect(
      handler.execute(new NoteUpdateCommand({ id, title: "other" })),
    ).rejects.toThrow(NoteNotFoundException);
    expect(save).not.toHaveBeenCalled();
  });

  it("rejects an invalid input with a problem for each wrong field", () => {
    const update = () =>
      new NoteUpdateCommand({ id: "1", title: "", content: "a\0b" });

    expect(update).toThrow(InvalidRequestException);
    expect(update).toThrow(
      expect.objectContaining({
        issues: ["#/id", "#/title", "#/content"].map((pointer) =>
          expect.objectContaining({ pointer }),
        ),
      }),
    );
  });
});
