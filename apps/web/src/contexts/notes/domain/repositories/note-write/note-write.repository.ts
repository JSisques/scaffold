import type { NoteContentValueObject } from "@/contexts/notes/domain/value-objects/note-content/note-content.vo";
import type { NoteTitleValueObject } from "@/contexts/notes/domain/value-objects/note-title/note-title.vo";

export const NOTE_WRITE_REPOSITORY_TOKEN = Symbol(
  "NOTE_WRITE_REPOSITORY_TOKEN",
);

export interface INoteDraft {
  readonly title: NoteTitleValueObject;
  readonly content: NoteContentValueObject;
}

export interface INoteWriteRepository {
  create(note: INoteDraft): Promise<{ id: string }>;
}
