import { Command, convertFields } from "@jsisques/ddd-kit/application";
import { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import type { INoteUpdateInput } from "./note-update.input";
import type { INoteUpdateResult } from "./note-update.result";

export class NoteUpdateCommand extends Command<INoteUpdateResult> {
  readonly noteId: NoteIdValueObject;
  readonly title?: NoteTitleValueObject;
  readonly content?: NoteContentValueObject;

  constructor(input: INoteUpdateInput) {
    super();
    const fields = convertFields(input, {
      id: (id) => new NoteIdValueObject(id),
      title: (title) =>
        title === undefined ? undefined : new NoteTitleValueObject(title),
      content: (content) =>
        content === undefined ? undefined : new NoteContentValueObject(content),
    });
    this.noteId = fields.id;
    this.title = fields.title;
    this.content = fields.content;
  }
}
