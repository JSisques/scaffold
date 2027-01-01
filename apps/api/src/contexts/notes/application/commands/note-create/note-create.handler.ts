import {
  generateIntegrationEvent,
  type ICommandHandler,
  type IClock,
  type IOutbox,
} from "@jsisques/ddd-kit/application";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { Inject } from "@nestjs/common";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { OUTBOX } from "@jsisques/nestjs-kit/messaging";
import { CLOCK_TOKEN } from "@/core/clock/clock-token.constants";
import { noteCreatedContract } from "@/contexts/notes/application/integration-events/note-created/note-created.integration-event";
import {
  type INoteBuilderFactory,
  NOTE_BUILDER_FACTORY_TOKEN,
} from "@/contexts/notes/domain/builders/note/note-builder.factory";
import {
  type INoteWriteRepository,
  NOTE_WRITE_REPOSITORY_TOKEN,
} from "@/contexts/notes/domain/repositories/note-write/note-write.repository";
import { NoteCreateCommand } from "./note-create.command";
import type { INoteCreateResult } from "./note-create.result";

@CommandHandler(NoteCreateCommand)
export class NoteCreateHandler implements ICommandHandler<NoteCreateCommand> {
  constructor(
    @Inject(NOTE_WRITE_REPOSITORY_TOKEN)
    private readonly notes: INoteWriteRepository,
    @Inject(NOTE_BUILDER_FACTORY_TOKEN)
    private readonly builders: INoteBuilderFactory,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
    @Inject(OUTBOX) private readonly outbox: IOutbox, // setup:if events
  ) {}

  async execute({
    title,
    content,
  }: NoteCreateCommand): Promise<INoteCreateResult> {
    const note = this.builders
      .create()
      .withTitle(title)
      .withContent(content)
      .withCreatedAt(new DateValueObject(this.clock.now()))
      .build();
    note.create();
    await this.notes.save(note);
    // setup:if events
    // In the transaction of the command: stored with the note, or not at all.
    const { id, title: text, createdAt } = note.toPrimitives();
    await this.outbox.append(
      generateIntegrationEvent({
        name: noteCreatedContract.name,
        version: noteCreatedContract.version,
        occurredAt: note.createdAt.value,
        payload: { noteId: id, title: text, createdAt },
      }),
    );
    // setup:end
    return { id: note.id.value };
  }
}
