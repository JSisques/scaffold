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
import { NoteUpdateCommand } from "./note-update.command";
import type { INoteUpdateResult } from "./note-update.result";

@CommandHandler(NoteUpdateCommand)
export class NoteUpdateHandler implements ICommandHandler<NoteUpdateCommand> {
  constructor(
    private readonly assertNoteExists: AssertNoteExistsService,
    @Inject(NOTE_WRITE_REPOSITORY_TOKEN)
    private readonly notes: INoteWriteRepository,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {}

  async execute({
    noteId,
    title,
    content,
  }: NoteUpdateCommand): Promise<INoteUpdateResult> {
    const note = await this.assertNoteExists.execute(noteId);
    note.update({ title, content }, new DateValueObject(this.clock.now()));
    await this.notes.save(note);
    return { id: note.id.value };
  }
}
