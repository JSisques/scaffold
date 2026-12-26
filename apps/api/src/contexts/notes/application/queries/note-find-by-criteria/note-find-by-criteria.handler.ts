import type { IQueryHandler } from "@jsisques/ddd-kit/application";
import {
  type Criteria,
  FilterFieldRegistry,
  PaginatedResult,
} from "@jsisques/ddd-kit/domain";
import { Inject } from "@nestjs/common";
import { QueryHandler } from "@jsisques/nestjs-kit/cqrs";
import {
  type INoteReadRepository,
  NOTE_READ_REPOSITORY_TOKEN,
} from "@/contexts/notes/domain/repositories/note-read/note-read.repository";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import { DEFAULT_PAGE_SIZE } from "@/contexts/notes/application/constants/default-page-size/default-page-size.constants";
import { NOTE_FILTER_FIELDS } from "@/contexts/notes/application/constants/note-filter-fields/note-filter-fields.constants";
import { NoteFindByCriteriaQuery } from "./note-find-by-criteria.query";

/** Enforces the allowed fields for every transport; each one limits the page size. */
@QueryHandler(NoteFindByCriteriaQuery)
export class NoteFindByCriteriaHandler implements IQueryHandler<NoteFindByCriteriaQuery> {
  private readonly fields = new FilterFieldRegistry(NOTE_FILTER_FIELDS);

  constructor(
    @Inject(NOTE_READ_REPOSITORY_TOKEN)
    private readonly notes: INoteReadRepository,
  ) {}

  async execute({
    criteria,
  }: NoteFindByCriteriaQuery): Promise<PaginatedResult<NoteViewModel>> {
    this.fields.assertAllowed(criteria);
    return this.notes.findByCriteria(this.paginated(criteria));
  }

  /** The same criteria, always paginated. */
  private paginated(criteria: Criteria): Criteria {
    return criteria.pagination === null
      ? criteria.paginate({ page: 1, pageSize: DEFAULT_PAGE_SIZE })
      : criteria;
  }
}
