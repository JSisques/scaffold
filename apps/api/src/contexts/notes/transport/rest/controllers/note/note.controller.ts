import type { IncomingMessage } from "node:http";
import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { FilterFieldRegistry } from "@jsisques/ddd-kit/domain";
import { parseCriteria, validateInput } from "@jsisques/ddd-kit/transport";
import { Body, Controller, Get, Inject, Post, Req } from "@nestjs/common";
import { COMMAND_BUS } from "../../../../../../core/buses/command-bus.constants";
import { QUERY_BUS } from "../../../../../../core/buses/query-bus.constants";
import { CreateNoteCommand } from "../../../../application/commands/create-note/create-note.command";
import { DEFAULT_PAGE_SIZE } from "../../../../application/constants/default-page-size/default-page-size.constants";
import { NOTE_FIELD_TYPES } from "../../../../application/constants/note-field-types/note-field-types.constants";
import { NOTE_FILTER_FIELDS } from "../../../../application/constants/note-filter-fields/note-filter-fields.constants";
import { FindNotesQuery } from "../../../../application/queries/find-notes/find-notes.query";
import { noteCreateRestRequestSchema } from "../../dtos/note-create-rest-request/note-create-rest.request.dto";

@Controller("notes")
export class NoteController {
  private readonly fields = new FilterFieldRegistry(NOTE_FILTER_FIELDS);

  constructor(
    @Inject(COMMAND_BUS) private readonly commandBus: ICommandBus,
    @Inject(QUERY_BUS) private readonly queryBus: IQueryBus,
  ) {}

  @Post()
  async create(@Body() body: unknown) {
    const input = await validateInput(noteCreateRestRequestSchema, body);
    return this.commandBus.dispatch(new CreateNoteCommand(input));
  }

  @Get()
  async find(@Req() request: IncomingMessage) {
    // The raw query string: Express parses brackets with its own rules.
    const query = new URL(request.url ?? "/", "http://localhost").search;
    const criteria = parseCriteria(query, {
      fields: this.fields,
      fieldTypes: NOTE_FIELD_TYPES,
      defaultPageSize: DEFAULT_PAGE_SIZE,
    });
    return this.queryBus.ask(new FindNotesQuery({ criteria }));
  }
}
