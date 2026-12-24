import type { IQueryHandler } from "@jsisques/ddd-kit/application";
import {
  type Criteria,
  FilterFieldRegistry,
  PaginatedResult,
} from "@jsisques/ddd-kit/domain";
import { Inject } from "@nestjs/common";
import { QueryHandler } from "@jsisques/nestjs-kit/cqrs";
import { InvalidPageSizeException } from "@/contexts/notes/domain/exceptions/invalid-page-size/invalid-page-size.exception";
import {
  type INoteReadRepository,
  NOTE_READ_REPOSITORY,
} from "@/contexts/notes/domain/repositories/note-read/note-read.repository";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";
import { DEFAULT_PAGE_SIZE } from "@/contexts/notes/application/constants/default-page-size/default-page-size.constants";
import { MAX_PAGE_SIZE } from "@/contexts/notes/application/constants/max-page-size/max-page-size.constants";
import { NOTE_FILTER_FIELDS } from "@/contexts/notes/application/constants/note-filter-fields/note-filter-fields.constants";
import { FindNotesQuery } from "./find-notes.query";

/** Enforces the allowed fields and the page size for every transport. */
@QueryHandler(FindNotesQuery)
export class FindNotesHandler implements IQueryHandler<FindNotesQuery> {
  private readonly fields = new FilterFieldRegistry(NOTE_FILTER_FIELDS);

  constructor(
    @Inject(NOTE_READ_REPOSITORY)
    private readonly notes: INoteReadRepository,
  ) {}

  async execute({
    criteria,
  }: FindNotesQuery): Promise<PaginatedResult<NoteViewModel>> {
    this.fields.assertAllowed(criteria);
    return this.notes.findByCriteria(this.bounded(criteria));
  }

  /** The same criteria, always paginated and never over the maximum. */
  private bounded(criteria: Criteria): Criteria {
    if (criteria.pagination === null) {
      return criteria.paginate({ page: 1, pageSize: DEFAULT_PAGE_SIZE });
    }
    if (criteria.pagination.pageSize > MAX_PAGE_SIZE) {
      throw new InvalidPageSizeException({
        pageSize: criteria.pagination.pageSize,
        maxPageSize: MAX_PAGE_SIZE,
      });
    }
    return criteria;
  }
}
