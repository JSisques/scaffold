import { Command, convertFields } from "@jsisques/ddd-kit/application";
import { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import type { INoteDeleteInput } from "./note-delete.input";
import type { INoteDeleteResult } from "./note-delete.result";

export class NoteDeleteCommand extends Command<INoteDeleteResult> {
  readonly noteId: NoteIdValueObject;

  constructor(input: INoteDeleteInput) {
    super();
    const fields = convertFields(input, {
      id: (id) => new NoteIdValueObject(id),
    });
    this.noteId = fields.id;
  }
}
