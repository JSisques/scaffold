import type { ICommandHandler, IClock } from "@jsisques/ddd-kit/application";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { Inject } from "@nestjs/common";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { CLOCK } from "@/core/clock/clock.constants";
import {
  type INoteBuilderFactory,
  NOTE_BUILDER_FACTORY,
} from "@/contexts/notes/domain/builders/note/note-builder.factory";
import {
  type INoteWriteRepository,
  NOTE_WRITE_REPOSITORY,
} from "@/contexts/notes/domain/repositories/note-write/note-write.repository";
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
    const note = this.builders
      .create()
      .withTitle(title)
      .withContent(content)
      .withCreatedAt(new DateValueObject(this.clock.now()))
      .build();
    note.create();
    await this.notes.save(note);
    return { id: note.id.value };
  }
}
