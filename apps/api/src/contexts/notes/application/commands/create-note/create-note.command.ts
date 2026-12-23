import { Command } from "@jsisques/ddd-kit/application";
import type { ICreateNoteInput } from "./create-note.input";
import type { ICreateNoteResult } from "./create-note.result";

export class CreateNoteCommand extends Command<ICreateNoteResult> {
  readonly title: string;
  readonly content: string;

  constructor(input: ICreateNoteInput) {
    super();
    this.title = input.title;
    this.content = input.content;
  }
}
