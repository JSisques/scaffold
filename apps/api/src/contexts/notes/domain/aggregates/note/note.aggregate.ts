import { AggregateRoot, type DateValueObject } from "@jsisques/ddd-kit/domain";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import type { INotePrimitives } from "@/contexts/notes/domain/primitives/note/note.primitives";
import type { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import type { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import type { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";

export interface INoteProps {
  id: NoteIdValueObject;
  title: NoteTitleValueObject;
  content: NoteContentValueObject;
  createdAt: DateValueObject;
  version?: number;
}

export class NoteAggregate extends AggregateRoot<NoteIdValueObject> {
  readonly title: NoteTitleValueObject;
  readonly content: NoteContentValueObject;
  readonly createdAt: DateValueObject;

  /** Only `NoteBuilder` calls it. */
  constructor(props: INoteProps) {
    super(props.id, props.version);
    this.title = props.title;
    this.content = props.content;
    this.createdAt = props.createdAt;
  }

  /** Records the creation of a new note; a stored one is only built. */
  create(): void {
    this.record(
      new NoteCreatedEvent({
        aggregateType: NoteAggregate.name,
        aggregateVersion: this.version + 1,
        occurredAt: this.createdAt.value,
        data: this.toPrimitives(),
      }),
    );
  }

  toPrimitives(): INotePrimitives {
    return {
      id: this.id.value,
      title: this.title.value,
      content: this.content.value,
      createdAt: this.createdAt.toPrimitives(),
    };
  }
}
