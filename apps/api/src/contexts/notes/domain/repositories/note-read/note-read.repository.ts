import type { IReadRepository } from "@jsisques/ddd-kit/domain";
import type { NoteIdValueObject } from "@/contexts/notes/domain/value-objects/note-id/note-id.vo";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";

export const NOTE_READ_REPOSITORY_TOKEN = Symbol("NOTE_READ_REPOSITORY_TOKEN");

export type INoteReadRepository = IReadRepository<
  NoteIdValueObject,
  NoteViewModel
>;
