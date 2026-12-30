import type { ICommandHandler, IClock } from "@jsisques/ddd-kit/application";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { Inject } from "@nestjs/common";
import { AssertNoteExistsService } from "@/contexts/notes/application/services/write/assert-note-exists/assert-note-exists.service";
import {
  type INoteWriteRepository,
  NOTE_WRITE_REPOSITORY_TOKEN,
} from "@/contexts/notes/domain/repositories/note-write/note-write.repository";
import { CLOCK_TOKEN } from "@/core/clock/clock-token.constants";
import { NoteDeleteCommand } from "./note-delete.command";
import type { INoteDeleteResult } from "./note-delete.result";

@CommandHandler(NoteDeleteCommand)
export class NoteDeleteHandler implements ICommandHandler<NoteDeleteCommand> {
  constructor(
    private readonly assertNoteExists: AssertNoteExistsService,
    @Inject(NOTE_WRITE_REPOSITORY_TOKEN)
    private readonly notes: INoteWriteRepository,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {}

  async execute({ noteId }: NoteDeleteCommand): Promise<INoteDeleteResult> {
    const note = await this.assertNoteExists.execute(noteId);
    note.delete(new DateValueObject(this.clock.now()));
    await this.notes.delete(note);
    return { id: note.id.value };
  }
}
