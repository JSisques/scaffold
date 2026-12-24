import { AggregateRoot } from "@jsisques/ddd-kit/domain";
import { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import type { NoteContent } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import type { NoteId } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import type { NoteTitle } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";

export interface INoteProps {
  id: NoteId;
  title: NoteTitle;
  content: NoteContent;
  createdAt: Date;
  version?: number;
}

export class Note extends AggregateRoot<NoteId> {
  readonly title: NoteTitle;
  readonly content: NoteContent;
  readonly createdAt: Date;

  /** Reconstitutes a stored note; a new one comes from `Note.create`. */
  constructor(props: INoteProps) {
    super(props.id, props.version);
    this.title = props.title;
    this.content = props.content;
    this.createdAt = props.createdAt;
  }

  static create(props: Omit<INoteProps, "version">): Note {
    const note = new Note(props);
    note.record(
      new NoteCreatedEvent({
        aggregateId: props.id.value,
        aggregateVersion: note.version + 1,
        occurredAt: props.createdAt,
        title: props.title.value,
      }),
    );
    return note;
  }
}
