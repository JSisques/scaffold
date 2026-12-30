import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { Criteria, FilterFieldRegistry } from "@jsisques/ddd-kit/domain";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { COMMAND_BUS, QUERY_BUS } from "@jsisques/nestjs-kit/cqrs";
import { CriteriaArg } from "@jsisques/nestjs-kit/graphql";
import { Inject } from "@nestjs/common";
import { Args, Mutation, Query, Resolver } from "@nestjs/graphql";
import { NoteCreateCommand } from "@/contexts/notes/application/commands/note-create/note-create.command";
import { NoteDeleteCommand } from "@/contexts/notes/application/commands/note-delete/note-delete.command";
import { NoteUpdateCommand } from "@/contexts/notes/application/commands/note-update/note-update.command";
import { NOTE_PERMISSIONS } from "@/contexts/notes/application/constants/note-permissions/note-permissions.constants";
import { DEFAULT_PAGE_SIZE } from "@/core/pagination/default-page-size.constants";
import { MAX_PAGE_SIZE } from "@/core/pagination/max-page-size.constants";
import { NOTE_FILTER_FIELDS } from "@/contexts/notes/application/constants/note-filter-fields/note-filter-fields.constants";
import { NoteFindByCriteriaQuery } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.query";
import { NoteCreateGraphqlRequestDto } from "@/contexts/notes/transport/graphql/dtos/note-create-graphql-request/note-create-graphql.request.dto";
import { NoteCreatedGraphqlResponseDto } from "@/contexts/notes/transport/graphql/dtos/note-created-graphql-response/note-created-graphql.response.dto";
import { NoteDeleteGraphqlRequestDto } from "@/contexts/notes/transport/graphql/dtos/note-delete-graphql-request/note-delete-graphql.request.dto";
import { NoteDeletedGraphqlResponseDto } from "@/contexts/notes/transport/graphql/dtos/note-deleted-graphql-response/note-deleted-graphql.response.dto";
import { NoteUpdateGraphqlRequestDto } from "@/contexts/notes/transport/graphql/dtos/note-update-graphql-request/note-update-graphql.request.dto";
import { NoteUpdatedGraphqlResponseDto } from "@/contexts/notes/transport/graphql/dtos/note-updated-graphql-response/note-updated-graphql.response.dto";
import { NotePageGraphqlResponseDto } from "@/contexts/notes/transport/graphql/dtos/note-page-graphql-response/note-page-graphql.response.dto";

@Resolver()
export class NoteResolver {
  constructor(
    @Inject(COMMAND_BUS) private readonly commandBus: ICommandBus,
    @Inject(QUERY_BUS) private readonly queryBus: IQueryBus,
  ) {}

  @RequirePermissions(NOTE_PERMISSIONS.write)
  @Mutation(() => NoteCreatedGraphqlResponseDto)
  createNote(
    @Args("input", { type: () => NoteCreateGraphqlRequestDto })
    input: NoteCreateGraphqlRequestDto,
  ) {
    return this.commandBus.dispatch(new NoteCreateCommand(input));
  }

  @RequirePermissions(NOTE_PERMISSIONS.write)
  @Mutation(() => NoteUpdatedGraphqlResponseDto)
  updateNote(
    @Args("input", { type: () => NoteUpdateGraphqlRequestDto })
    input: NoteUpdateGraphqlRequestDto,
  ) {
    return this.commandBus.dispatch(new NoteUpdateCommand(input));
  }

  @RequirePermissions(NOTE_PERMISSIONS.write)
  @Mutation(() => NoteDeletedGraphqlResponseDto)
  deleteNote(
    @Args("input", { type: () => NoteDeleteGraphqlRequestDto })
    input: NoteDeleteGraphqlRequestDto,
  ) {
    return this.commandBus.dispatch(new NoteDeleteCommand(input));
  }

  @RequirePermissions(NOTE_PERMISSIONS.read)
  @Query(() => NotePageGraphqlResponseDto)
  notes(
    @CriteriaArg({
      fields: new FilterFieldRegistry(NOTE_FILTER_FIELDS),
      defaultPageSize: DEFAULT_PAGE_SIZE,
      maxPageSize: MAX_PAGE_SIZE,
    })
    criteria: Criteria,
  ) {
    return this.queryBus.ask(new NoteFindByCriteriaQuery({ criteria }));
  }
}
