import { AggregateRoot, type DateValueObject } from "@jsisques/ddd-kit/domain";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import { NoteDeletedEvent } from "@/contexts/notes/domain/events/note-deleted/note-deleted.event";
import { NoteUpdatedEvent } from "@/contexts/notes/domain/events/note-updated/note-updated.event";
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

/** What an update can change. A field left out keeps its value. */
export interface INoteChanges {
  title?: NoteTitleValueObject;
  content?: NoteContentValueObject;
}

export class NoteAggregate extends AggregateRoot<NoteIdValueObject> {
  private _title: NoteTitleValueObject;
  private _content: NoteContentValueObject;
  readonly createdAt: DateValueObject;

  /** Only `NoteBuilder` calls it. */
  constructor(props: INoteProps) {
    super(props.id, props.version);
    this._title = props.title;
    this._content = props.content;
    this.createdAt = props.createdAt;
  }

  get title(): NoteTitleValueObject {
    return this._title;
  }

  get content(): NoteContentValueObject {
    return this._content;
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

  update(changes: INoteChanges, updatedAt: DateValueObject): void {
    this._title = changes.title ?? this._title;
    this._content = changes.content ?? this._content;
    this.record(
      new NoteUpdatedEvent({
        aggregateType: NoteAggregate.name,
        aggregateVersion: this.version + 1,
        occurredAt: updatedAt.value,
        data: this.toPrimitives(),
      }),
    );
  }

  /** Records the deletion; the repository removes the row. */
  delete(deletedAt: DateValueObject): void {
    this.record(
      new NoteDeletedEvent({
        aggregateType: NoteAggregate.name,
        aggregateVersion: this.version + 1,
        occurredAt: deletedAt.value,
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
