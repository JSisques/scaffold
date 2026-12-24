import type { ICommandHandler, IClock } from "@jsisques/ddd-kit/application";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { Inject } from "@nestjs/common";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { CLOCK } from "@/core/clock/clock.constants";
import type { Note } from "@/contexts/notes/domain/aggregates/note/note.aggregate";
import {
  type INoteBuilderFactory,
  NOTE_BUILDER_FACTORY,
} from "@/contexts/notes/domain/builders/note/note-builder.factory";
import {
  type INoteWriteRepository,
  NOTE_WRITE_REPOSITORY,
} from "@/contexts/notes/domain/repositories/note-write/note-write.repository";
import { NoteContent } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import { NoteTitle } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";
import { CreateNoteCommand } from "./create-note.command";
import type { ICreateNoteResult } from "./create-note.result";

@CommandHandler(CreateNoteCommand)
export class CreateNoteHandler implements ICommandHandler<CreateNoteCommand> {
  constructor(
    @Inject(NOTE_WRITE_REPOSITORY)
    private readonly notes: INoteWriteRepository,
    @Inject(NOTE_BUILDER_FACTORY)
    private readonly builders: INoteBuilderFactory,
    @Inject(CLOCK) private readonly clock: IClock,
  ) {}

  async execute({
    title,
    content,
  }: CreateNoteCommand): Promise<ICreateNoteResult> {
    return this.store(this.build(title, content));
  }

  private async store(note: Note): Promise<ICreateNoteResult> {
    note.create();
    await this.notes.save(note);
    return { id: note.id.value };
  }

  private build(title: string, content: string): Note {
    return this.builders
      .create()
      .withTitle(new NoteTitle({ value: title }))
      .withContent(new NoteContent({ value: content }))
      .withCreatedAt(new DateValueObject(this.clock.now()))
      .build();
  }
}
