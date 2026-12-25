import { Command } from "@jsisques/ddd-kit/application";
import type { INoteCreateInput } from "@/contexts/notes/application/commands/note-create/note-create.input";
import type { INoteCreateResult } from "@/contexts/notes/application/commands/note-create/note-create.result";
import { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";

export class NoteCreateCommand extends Command<INoteCreateResult> {
  readonly title: NoteTitleValueObject;
  readonly content: NoteContentValueObject;

  constructor(input: INoteCreateInput) {
    super();
    this.title = new NoteTitleValueObject(input.title);
    this.content = new NoteContentValueObject(input.content);
  }
}
