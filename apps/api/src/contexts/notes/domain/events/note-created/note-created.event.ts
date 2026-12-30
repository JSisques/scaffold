import { DomainEvent } from "@jsisques/ddd-kit/domain";
import type { INotePrimitives } from "@/contexts/notes/domain/primitives/note/note.primitives";

export class NoteCreatedEvent extends DomainEvent<INotePrimitives> {
  static readonly EVENT_NAME = "NOTE_CREATED";
}
