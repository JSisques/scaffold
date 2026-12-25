import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { Criteria, FilterFieldRegistry } from "@jsisques/ddd-kit/domain";
import { COMMAND_BUS, QUERY_BUS } from "@jsisques/nestjs-kit/cqrs";
import { QueryCriteria } from "@jsisques/nestjs-kit/http";
import { Body, Controller, Get, Inject, Post } from "@nestjs/common";
import type { z } from "zod";
import { NoteCreateCommand } from "@/contexts/notes/application/commands/note-create/note-create.command";
import { DEFAULT_PAGE_SIZE } from "@/contexts/notes/application/constants/default-page-size/default-page-size.constants";
import { MAX_PAGE_SIZE } from "@/contexts/notes/application/constants/max-page-size/max-page-size.constants";
import { NOTE_FIELD_TYPES } from "@/contexts/notes/application/constants/note-field-types/note-field-types.constants";
import { NOTE_FILTER_FIELDS } from "@/contexts/notes/application/constants/note-filter-fields/note-filter-fields.constants";
import { NoteFindByCriteriaQuery } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.query";
import { noteCreateRestRequestSchema } from "@/contexts/notes/transport/rest/dtos/note-create-rest-request/note-create-rest.request.dto";

@Controller("notes")
export class NoteController {
  constructor(
    @Inject(COMMAND_BUS) private readonly commandBus: ICommandBus,
    @Inject(QUERY_BUS) private readonly queryBus: IQueryBus,
  ) {}

  @Post()
  create(
    @Body({ schema: noteCreateRestRequestSchema })
    body: z.infer<typeof noteCreateRestRequestSchema>,
  ) {
    return this.commandBus.dispatch(new NoteCreateCommand(body));
  }

  @Get()
  find(
    @QueryCriteria({
      fields: new FilterFieldRegistry(NOTE_FILTER_FIELDS),
      fieldTypes: NOTE_FIELD_TYPES,
      defaultPageSize: DEFAULT_PAGE_SIZE,
      maxPageSize: MAX_PAGE_SIZE,
    })
    criteria: Criteria,
  ) {
    return this.queryBus.ask(new NoteFindByCriteriaQuery({ criteria }));
  }
}
