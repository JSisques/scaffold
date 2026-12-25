import { Query } from "@jsisques/ddd-kit/application";
import type { Criteria, PaginatedResult } from "@jsisques/ddd-kit/domain";
import type { INoteFindByCriteriaInput } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.input";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";

export class NoteFindByCriteriaQuery extends Query<
  PaginatedResult<NoteViewModel>
> {
  readonly criteria: Criteria;
  readonly signal: AbortSignal | undefined;

  constructor(input: INoteFindByCriteriaInput) {
    super();
    this.criteria = input.criteria;
    this.signal = input.signal;
  }
}
