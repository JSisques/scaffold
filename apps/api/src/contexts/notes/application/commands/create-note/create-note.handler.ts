import type { ICommandHandler, IClock } from "@jsisques/ddd-kit/application";
import { generateUuidV7 } from "@jsisques/ddd-kit/domain";
import { Inject } from "@nestjs/common";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { CLOCK } from "@/core/clock/clock.constants";
import { Note } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import {
  type INoteWriteRepository,
  NOTE_WRITE_REPOSITORY,
} from "@/contexts/notes/domain/repositories/note-write/note-write.repository";
import { NoteContent } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteId } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import { NoteTitle } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import { CreateNoteCommand } from "./create-note.command";
import type { ICreateNoteResult } from "./create-note.result";

@CommandHandler(CreateNoteCommand)
export class CreateNoteHandler implements ICommandHandler<CreateNoteCommand> {
  constructor(
    @Inject(NOTE_WRITE_REPOSITORY)
    private readonly notes: INoteWriteRepository,
    @Inject(CLOCK) private readonly clock: IClock,
  ) {}

  async execute({
    title,
    content,
  }: CreateNoteCommand): Promise<ICreateNoteResult> {
    return this.store(
      Note.create({
        id: new NoteId({ value: generateUuidV7() }),
        title: new NoteTitle({ value: title }),
        content: new NoteContent({ value: content }),
        createdAt: this.clock.now(),
      }),
    );
  }

  private async store(note: Note): Promise<ICreateNoteResult> {
    await this.notes.save(note);
    return { id: note.id.value };
  }
}
