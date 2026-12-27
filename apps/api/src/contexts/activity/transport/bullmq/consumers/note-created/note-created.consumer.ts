import type {
  ICommandBus,
  IntegrationEvent,
} from "@jsisques/ddd-kit/application";
import { COMMAND_BUS } from "@jsisques/nestjs-kit/cqrs";
import {
  type IIntegrationEventHandler,
  IntegrationEventHandler,
} from "@jsisques/nestjs-kit/messaging";
import { Inject } from "@nestjs/common";
import { ActivityRecordCommand } from "@/contexts/activity/application/commands/activity-record/activity-record.command";
// The only thing that this context knows of `notes`.
import {
  noteCreatedContract,
  type NoteCreatedPayload,
} from "@/contexts/notes/application/integration-events/note-created/note-created.integration-event";

@IntegrationEventHandler(noteCreatedContract)
export class NoteCreatedConsumer implements IIntegrationEventHandler<NoteCreatedPayload> {
  constructor(@Inject(COMMAND_BUS) private readonly commands: ICommandBus) {}

  async handle(event: IntegrationEvent<NoteCreatedPayload>): Promise<void> {
    await this.commands.dispatch(
      new ActivityRecordCommand({
        id: event.eventId,
        subjectId: event.payload.noteId,
        occurredAt: event.occurredAt,
      }),
    );
  }
}
