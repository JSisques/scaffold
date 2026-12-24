import { DomainEvent, generateEventMetadata } from "@jsisques/ddd-kit/domain";
import type { INotePrimitives } from "@/contexts/notes/domain/primitives/note/note.primitives";

export interface INoteCreatedEventProps {
  aggregateVersion: number;
  occurredAt: Date;
  note: INotePrimitives;
}

export class NoteCreatedEvent extends DomainEvent {
  static readonly EVENT_NAME = "NOTE_CREATED";

  readonly note: INotePrimitives;

  constructor(props: INoteCreatedEventProps) {
    super(
      generateEventMetadata({
        aggregateId: props.note.id,
        aggregateType: "Note",
        aggregateVersion: props.aggregateVersion,
        occurredAt: props.occurredAt,
      }),
    );
    this.note = props.note;
  }
}
