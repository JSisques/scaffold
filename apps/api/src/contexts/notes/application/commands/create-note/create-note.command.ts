import { Command } from "@jsisques/ddd-kit/application";
import { NoteContent } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteTitle } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import type { ICreateNoteInput } from "./create-note.input";
import type { ICreateNoteResult } from "./create-note.result";

export class CreateNoteCommand extends Command<ICreateNoteResult> {
  readonly title: NoteTitle;
  readonly content: NoteContent;

  constructor(input: ICreateNoteInput) {
    super();
    this.title = new NoteTitle({ value: input.title });
    this.content = new NoteContent({ value: input.content });
  }
}
