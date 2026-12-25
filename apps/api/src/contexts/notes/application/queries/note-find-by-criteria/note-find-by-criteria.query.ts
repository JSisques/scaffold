import { Query } from "@jsisques/ddd-kit/application";
import type { Criteria, PaginatedResult } from "@jsisques/ddd-kit/domain";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import type { INoteFindByCriteriaInput } from "./note-find-by-criteria.input";

export class NoteFindByCriteriaQuery extends Query<
  PaginatedResult<NoteViewModel>
> {
  readonly criteria: Criteria;

  constructor(input: INoteFindByCriteriaInput) {
    super();
    this.criteria = input.criteria;
  }
}
