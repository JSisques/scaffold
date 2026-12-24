import { Query } from "@jsisques/ddd-kit/application";
import type { Criteria, PaginatedResult } from "@jsisques/ddd-kit/domain";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import type { IFindNotesInput } from "./find-notes.input";

export class FindNotesQuery extends Query<PaginatedResult<NoteViewModel>> {
  readonly criteria: Criteria;

  constructor(input: IFindNotesInput) {
    super();
    this.criteria = input.criteria;
  }
}
