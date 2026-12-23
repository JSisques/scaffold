import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { toCriteria } from "@jsisques/ddd-kit/graphql";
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
        filters: filters?.map(({ field, operator, value, values }) => ({
          field,
          operator,
          value: (values ?? value) as string,
        })),
        sorts,
        pagination,
      },
      { fieldTypes: NOTE_FIELD_TYPES, defaultPageSize: DEFAULT_PAGE_SIZE },
    );
    return this.queryBus.ask(new FindNotesQuery({ criteria }));
  }
}
