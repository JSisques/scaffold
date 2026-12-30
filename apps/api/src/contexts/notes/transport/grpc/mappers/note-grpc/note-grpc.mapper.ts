import type { FilterValue, PaginatedResult } from "@jsisques/ddd-kit/domain";
import type { ICriteriaInput } from "@jsisques/ddd-kit/transport";
import { Injectable } from "@nestjs/common";
import type {
  ICreateNoteResponse,
  IDeleteNoteResponse,
  IFindNotesByCriteriaRequest,
  IFindNotesByCriteriaResponse,
  INote,
  IUpdateNoteResponse,
} from "@repo/contracts/notes";
import type { INoteCreateResult } from "@/contexts/notes/application/commands/note-create/note-create.result";
import type { INoteDeleteResult } from "@/contexts/notes/application/commands/note-delete/note-delete.result";
import type { INoteUpdateResult } from "@/contexts/notes/application/commands/note-update/note-update.result";
import type { NoteCreatedEvent } from "@/contexts/notes/domain/events/note-created/note-created.event";
import type { NoteViewModel } from "@/contexts/notes/domain/view-models/note/note.view-model";

// `FILTER_OPERATOR_EQ` is `eq`. An unknown one, also a number that the `.proto`
// does not have, is left for `toCriteria` to refuse.
const toName = (value: unknown, prefix: string) =>
  String(value).replace(prefix, "").toLowerCase();

/** The responses are the types generated from the `.proto`. */
@Injectable()
export class NoteGrpcMapper {
  toCriteriaInput({
    filters,
    sorts,
    pagination,
  }: IFindNotesByCriteriaRequest): ICriteriaInput {
    return {
      filters: filters.map(({ field, operator, values }) => {
        const name = toName(operator, "FILTER_OPERATOR_");
        // `in` takes the list, and the others its only value. `toCriteria`
        // refuses what is left: a list, or no value.
        const value = name === "in" || values.length > 1 ? values : values[0];
        return {
          field,
          operator: name,
          value: (values.length ? value : undefined) as FilterValue,
        };
      }),
      sorts: sorts.map(({ field, direction }) => ({
        field,
        direction: toName(direction, "SORT_DIRECTION_"),
      })),
      pagination,
    };
  }

  toResponse(note: NoteViewModel): INote {
    return {
      id: note.id,
      title: note.title,
      content: note.content,
      createdAt: note.createdAt.toISOString(),
      version: note.version,
    };
  }

  toEventResponse({ data, aggregateVersion }: NoteCreatedEvent): INote {
    return {
      id: data.id,
      title: data.title,
      content: data.content,
      createdAt: data.createdAt,
      version: aggregateVersion,
    };
  }

  toPageResponse(
    page: PaginatedResult<NoteViewModel>,
  ): IFindNotesByCriteriaResponse {
    return {
      items: page.items.map((note) => this.toResponse(note)),
      total: page.total,
      page: page.page,
      pageSize: page.pageSize,
    };
  }

  toCreatedResponse(result: INoteCreateResult): ICreateNoteResponse {
    return { id: result.id };
  }

  toUpdatedResponse(result: INoteUpdateResult): IUpdateNoteResponse {
    return { id: result.id };
  }

  toDeletedResponse(result: INoteDeleteResult): IDeleteNoteResponse {
    return { id: result.id };
  }
}
