import type { Criteria, PaginatedResult } from "@jsisques/ddd-kit/domain";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";

export const NOTE_READ_REPOSITORY_TOKEN = Symbol("NOTE_READ_REPOSITORY_TOKEN");

export interface INoteReadRepository {
  findByCriteria(
    criteria: Criteria,
    signal?: AbortSignal,
  ): Promise<PaginatedResult<NoteViewModel>>;
}
