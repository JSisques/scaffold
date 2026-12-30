import { Command, convertFields } from "@jsisques/ddd-kit/application";
import { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import type { INoteCreateInput } from "./note-create.input";
import type { INoteCreateResult } from "./note-create.result";

export class NoteCreateCommand extends Command<INoteCreateResult> {
  readonly title: NoteTitleValueObject;
  readonly content: NoteContentValueObject;

  constructor(input: INoteCreateInput) {
    super();
    const fields = convertFields(input, {
      title: (title) => new NoteTitleValueObject(title),
      content: (content) => new NoteContentValueObject(content),
    });
    this.title = fields.title;
    this.content = fields.content;
  }
}
