import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { toCriteria } from "@jsisques/ddd-kit/graphql";
import { InvalidRequestException } from "@jsisques/ddd-kit/transport";
import { Inject } from "@nestjs/common";
import { Args, Mutation, Query, Resolver } from "@nestjs/graphql";
import { COMMAND_BUS } from "../../../../../../core/buses/command-bus.constants";
import { QUERY_BUS } from "../../../../../../core/buses/query-bus.constants";
import { CreateNoteCommand } from "../../../../application/commands/create-note/create-note.command";
import { DEFAULT_PAGE_SIZE } from "../../../../application/constants/default-page-size/default-page-size.constants";
import { NOTE_FIELD_TYPES } from "../../../../application/constants/note-field-types/note-field-types.constants";
import { FindNotesQuery } from "../../../../application/queries/find-notes/find-notes.query";
import { NoteCreateGraphqlRequestDto } from "../../dtos/note-create-graphql-request/note-create-graphql.request.dto";
import {
  NoteFilterGraphqlRequestDto,
  NotePaginationGraphqlRequestDto,
  NoteSortGraphqlRequestDto,
} from "../../dtos/note-find-graphql-request/note-find-graphql.request.dto";
import {
  NoteCreatedGraphqlResponseDto,
  NotePageGraphqlResponseDto,
} from "../../dtos/note-graphql-response/note-graphql.response.dto";

/** The operand of the filter: `values` for `in`, `value` for the rest. */
function operand(filter: NoteFilterGraphqlRequestDto, index: number): string {
  const [used, unused] =
    filter.operator === "in"
      ? (["values", "value"] as const)
      : (["value", "values"] as const);
  if (filter[unused] != null) {
    throw new InvalidRequestException([
      {
        parameter: `filters[${index}].${unused}`,
        detail: `not used by the operator "${filter.operator}", give "${used}"`,
      },
    ]);
  }
  // `toCriteria` checks the type at runtime.
  return filter[used] as string;
}

@Resolver()
export class NoteResolver {
  constructor(
    @Inject(COMMAND_BUS) private readonly commandBus: ICommandBus,
    @Inject(QUERY_BUS) private readonly queryBus: IQueryBus,
  ) {}

  @Mutation(() => NoteCreatedGraphqlResponseDto)
  createNote(
    @Args("input", { type: () => NoteCreateGraphqlRequestDto })
    input: NoteCreateGraphqlRequestDto,
  ) {
    return this.commandBus.dispatch(new CreateNoteCommand(input));
  }

  @Query(() => NotePageGraphqlResponseDto)
  async notes(
    @Args("filters", {
      type: () => [NoteFilterGraphqlRequestDto],
      nullable: true,
    })
    filters?: NoteFilterGraphqlRequestDto[],
    @Args("sorts", { type: () => [NoteSortGraphqlRequestDto], nullable: true })
    sorts?: NoteSortGraphqlRequestDto[],
    @Args("pagination", {
      type: () => NotePaginationGraphqlRequestDto,
      nullable: true,
    })
    pagination?: NotePaginationGraphqlRequestDto,
  ) {
    const criteria = toCriteria(
      {
        filters: filters?.map((filter, index) => ({
          field: filter.field,
          operator: filter.operator,
          value: operand(filter, index),
        })),
        sorts,
        pagination,
      },
      { fieldTypes: NOTE_FIELD_TYPES, defaultPageSize: DEFAULT_PAGE_SIZE },
    );
    return this.queryBus.ask(new FindNotesQuery({ criteria }));
  }
}
