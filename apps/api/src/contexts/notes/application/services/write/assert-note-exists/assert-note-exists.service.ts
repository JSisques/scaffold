import { Inject, Injectable } from "@nestjs/common";
import type { NoteAggregate } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import { NoteNotFoundException } from "@/contexts/notes/domain/exceptions/note-not-found/note-not-found.exception";
import {
  type INoteWriteRepository,
  NOTE_WRITE_REPOSITORY_TOKEN,
} from "@/contexts/notes/domain/repositories/note-write/note-write.repository";
import type { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";

/** Gives the note of an id, and throws if there is none. */
@Injectable()
export class AssertNoteExistsService {
  constructor(
    @Inject(NOTE_WRITE_REPOSITORY_TOKEN)
    private readonly notes: INoteWriteRepository,
  ) {}

  async execute(id: NoteIdValueObject): Promise<NoteAggregate> {
    const note = await this.notes.findById(id);
    if (!note) {
      throw new NoteNotFoundException({ id: id.value });
    }
    return note;
  }
}
