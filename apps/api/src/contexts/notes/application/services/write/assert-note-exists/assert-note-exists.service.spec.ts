import { describe, expect, it } from "vitest";
import type { NoteAggregate } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import type { INoteWriteRepository } from "@/contexts/notes/domain/repositories/note-write/note-write.repository";
import { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { AssertNoteExistsService } from "./assert-note-exists.service";

const id = new NoteIdValueObject("01890a5d-ac96-774b-bcce-b302099a8057");
const serviceWith = (found: NoteAggregate | null) =>
  new AssertNoteExistsService({
    findById: async () => found,
  } as unknown as INoteWriteRepository);

describe("AssertNoteExistsService", () => {
  it("gives the note", async () => {
    const note = {} as NoteAggregate;

    await expect(serviceWith(note).execute(id)).resolves.toBe(note);
  });

  it("rejects an id without a note", async () => {
    await expect(serviceWith(null).execute(id)).rejects.toMatchObject({
      code: "NOTE_NOT_FOUND",
      message: `Note ${id.value} does not exist`,
    });
  });
});
