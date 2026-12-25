import type { IQueryHandler } from "@jsisques/ddd-kit/application";
import type { PaginatedResult } from "@jsisques/ddd-kit/domain";
import type { NoteFindByCriteriaQuery } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.query";
import type { INoteReadRepository } from "@/contexts/notes/domain/repositories/note-read/note-read.repository";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";

export class NoteFindByCriteriaHandler implements IQueryHandler<NoteFindByCriteriaQuery> {
  constructor(private readonly repository: INoteReadRepository) {}

  execute(
    query: NoteFindByCriteriaQuery,
  ): Promise<PaginatedResult<NoteViewModel>> {
    return this.repository.findByCriteria(query.criteria, query.signal);
  }
}
