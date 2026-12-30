import type { ICommandBus, IQueryBus } from "@jsisques/ddd-kit/application";
import { Criteria } from "@jsisques/ddd-kit/domain";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { COMMAND_BUS, QUERY_BUS } from "@jsisques/nestjs-kit/cqrs";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Inject,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiOkResponse,
} from "@nestjs/swagger";
import type { z } from "zod";
import { NoteCreateCommand } from "@/contexts/notes/application/commands/note-create/note-create.command";
import { NoteDeleteCommand } from "@/contexts/notes/application/commands/note-delete/note-delete.command";
import { NoteUpdateCommand } from "@/contexts/notes/application/commands/note-update/note-update.command";
import { NOTE_PERMISSIONS } from "@/contexts/notes/application/constants/note-permissions/note-permissions.constants";
import { ApiProblems } from "@/core/openapi/api-problems.decorator";
import { ListCriteria } from "@/core/openapi/list-criteria.decorator";
import { DEFAULT_PAGE_SIZE } from "@/core/pagination/default-page-size.constants";
import { MAX_PAGE_SIZE } from "@/core/pagination/max-page-size.constants";
import { NOTE_FILTER_FIELDS } from "@/contexts/notes/application/constants/note-filter-fields/note-filter-fields.constants";
import { NoteFindByCriteriaQuery } from "@/contexts/notes/application/queries/note-find-by-criteria/note-find-by-criteria.query";
import { NoteCreatedRestResponseDto } from "@/contexts/notes/transport/rest/dtos/note-created-rest-response/note-created-rest.response.dto";
import { noteCreateRestRequestSchema } from "@/contexts/notes/transport/rest/dtos/note-create-rest-request/note-create-rest.request.dto";
import { noteUpdateRestRequestSchema } from "@/contexts/notes/transport/rest/dtos/note-update-rest-request/note-update-rest.request.dto";
import { NoteUpdatedRestResponseDto } from "@/contexts/notes/transport/rest/dtos/note-updated-rest-response/note-updated-rest.response.dto";
import { NotePageRestResponseDto } from "@/contexts/notes/transport/rest/dtos/note-page-rest-response/note-page-rest.response.dto";
import { NoteRestMapper } from "@/contexts/notes/transport/rest/mappers/note-rest/note-rest.mapper";

@ApiBearerAuth()
@Controller("notes")
export class NoteController {
  constructor(
    @Inject(COMMAND_BUS) private readonly commandBus: ICommandBus,
    @Inject(QUERY_BUS) private readonly queryBus: IQueryBus,
    private readonly mapper: NoteRestMapper,
  ) {}

  @RequirePermissions(NOTE_PERMISSIONS.write)
  @Post()
  @ApiCreatedResponse({ type: NoteCreatedRestResponseDto })
  @ApiProblems(400, 401, 403, 413, 415, 503)
  async create(
    @Body({ schema: noteCreateRestRequestSchema })
    body: z.infer<typeof noteCreateRestRequestSchema>,
  ): Promise<NoteCreatedRestResponseDto> {
    return this.mapper.toCreatedResponse(
      await this.commandBus.dispatch(new NoteCreateCommand(body)),
    );
  }

  @RequirePermissions(NOTE_PERMISSIONS.write)
  @Patch(":id")
  @ApiOkResponse({ type: NoteUpdatedRestResponseDto })
  @ApiProblems(400, 401, 403, 404, 409, 413, 415, 503)
  async update(
    @Param("id") id: string,
    @Body({ schema: noteUpdateRestRequestSchema })
    body: z.infer<typeof noteUpdateRestRequestSchema>,
  ): Promise<NoteUpdatedRestResponseDto> {
    return this.mapper.toUpdatedResponse(
      await this.commandBus.dispatch(new NoteUpdateCommand({ ...body, id })),
    );
  }

  @RequirePermissions(NOTE_PERMISSIONS.write)
  @Delete(":id")
  @HttpCode(204)
  @ApiNoContentResponse()
  @ApiProblems(400, 401, 403, 404, 409, 503)
  async delete(@Param("id") id: string): Promise<void> {
    await this.commandBus.dispatch(new NoteDeleteCommand({ id }));
  }

  @RequirePermissions(NOTE_PERMISSIONS.read)
  @Get()
  @ApiOkResponse({ type: NotePageRestResponseDto })
  @ApiProblems(400, 401, 403, 503)
  async find(
    @ListCriteria({
      fields: NOTE_FILTER_FIELDS,
      defaultPageSize: DEFAULT_PAGE_SIZE,
      maxPageSize: MAX_PAGE_SIZE,
    })
    criteria: Criteria,
  ): Promise<NotePageRestResponseDto> {
    return this.mapper.toPageResponse(
      await this.queryBus.ask(new NoteFindByCriteriaQuery({ criteria })),
    );
  }
}
