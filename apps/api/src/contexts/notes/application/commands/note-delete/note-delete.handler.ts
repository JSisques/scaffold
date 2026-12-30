import type { ICommandHandler } from "@jsisques/ddd-kit/application";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { Inject } from "@nestjs/common";
import { AssertNoteExistsService } from "@/contexts/notes/application/services/write/assert-note-exists/assert-note-exists.service";
import {
  type INoteWriteRepository,
  NOTE_WRITE_REPOSITORY_TOKEN,
} from "@/contexts/notes/domain/repositories/note-write/note-write.repository";
import { NoteDeleteCommand } from "./note-delete.command";
import type { INoteDeleteResult } from "./note-delete.result";

@CommandHandler(NoteDeleteCommand)
export class NoteDeleteHandler implements ICommandHandler<NoteDeleteCommand> {
  constructor(
    private readonly assertNoteExists: AssertNoteExistsService,
    @Inject(NOTE_WRITE_REPOSITORY_TOKEN)
    private readonly notes: INoteWriteRepository,
  ) {}

  async execute({ noteId }: NoteDeleteCommand): Promise<INoteDeleteResult> {
    const note = await this.assertNoteExists.execute(noteId);
    note.delete();
    await this.notes.delete(note);
    return { id: note.id.value };
  }
}
