import { DomainEvent, generateEventMetadata } from "@jsisques/ddd-kit/domain";

export interface INoteCreatedEventProps {
  aggregateId: string;
  aggregateVersion: number;
  occurredAt: Date;
  title: string;
}

export class NoteCreatedEvent extends DomainEvent {
  static readonly EVENT_NAME = "NOTE_CREATED";

  readonly title: string;

  constructor(props: INoteCreatedEventProps) {
    super(
      generateEventMetadata({
        aggregateId: props.aggregateId,
        aggregateType: "Note",
        aggregateVersion: props.aggregateVersion,
        occurredAt: props.occurredAt,
      }),
    );
    this.title = props.title;
  }
}
