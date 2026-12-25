import { Command } from "@jsisques/ddd-kit/application";
import { NoteContent } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteTitle } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import type { INoteCreateInput } from "./note-create.input";
import type { INoteCreateResult } from "./note-create.result";

export class NoteCreateCommand extends Command<INoteCreateResult> {
  readonly title: NoteTitle;
  readonly content: NoteContent;

  constructor(input: INoteCreateInput) {
    super();
    this.title = new NoteTitle(input.title);
    this.content = new NoteContent(input.content);
  }
}
