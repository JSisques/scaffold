import type { IReadRepository } from "@jsisques/ddd-kit/domain";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";

export const NOTE_READ_REPOSITORY = Symbol("NOTE_READ_REPOSITORY");

export type INoteReadRepository = IReadRepository<string, NoteViewModel>;
