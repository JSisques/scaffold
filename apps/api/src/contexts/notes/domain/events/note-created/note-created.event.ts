import { DomainEvent, generateEventMetadata } from "@jsisques/ddd-kit/domain";
import type { INotePrimitives } from "@/contexts/notes/domain/primitives/note/note.primitives";

export interface INoteCreatedEventProps {
  aggregateType: string;
  aggregateVersion: number;
  occurredAt: Date;
  data: INotePrimitives;
}

export class NoteCreatedEvent extends DomainEvent {
  static readonly EVENT_NAME = "NOTE_CREATED";

  readonly data: INotePrimitives;

  constructor(props: INoteCreatedEventProps) {
    super(
      generateEventMetadata({
        aggregateId: props.data.id,
        aggregateType: props.aggregateType,
        aggregateVersion: props.aggregateVersion,
        occurredAt: props.occurredAt,
      }),
    );
    this.data = props.data;
  }
}
