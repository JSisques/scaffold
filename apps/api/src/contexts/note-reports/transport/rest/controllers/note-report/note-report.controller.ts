import type { ICommandBus } from "@jsisques/ddd-kit/application";
import { RequirePermissions } from "@jsisques/nestjs-kit/auth";
import { COMMAND_BUS } from "@jsisques/nestjs-kit/cqrs";
import { Controller, HttpCode, Inject, Post } from "@nestjs/common";
import { ApiAcceptedResponse, ApiBearerAuth } from "@nestjs/swagger";
import { NoteReportRequestCommand } from "@/contexts/note-reports/application/commands/note-report-request/note-report-request.command";
import { NoteReportRequestedRestResponseDto } from "@/contexts/note-reports/transport/rest/dtos/note-report-requested-rest-response/note-report-requested-rest.response.dto";
import { NoteReportRestMapper } from "@/contexts/note-reports/transport/rest/mappers/note-report-rest/note-report-rest.mapper";
import { NOTE_REPORT_PERMISSIONS } from "@/contexts/note-reports/application/constants/note-report-permissions/note-report-permissions.constants";
import { ApiProblems } from "@/core/openapi/api-problems.decorator";

@ApiBearerAuth()
@Controller("notes/reports")
export class NoteReportController {
  constructor(
    @Inject(COMMAND_BUS) private readonly commandBus: ICommandBus,
    private readonly mapper: NoteReportRestMapper,
  ) {}

  // Accepted: the worker builds it later.
  @RequirePermissions(NOTE_REPORT_PERMISSIONS.write)
  @Post()
  @HttpCode(202)
  @ApiAcceptedResponse({ type: NoteReportRequestedRestResponseDto })
  @ApiProblems(400, 401, 403, 413, 415, 503)
  async request(): Promise<NoteReportRequestedRestResponseDto> {
    return this.mapper.toRequestedResponse(
      await this.commandBus.dispatch(new NoteReportRequestCommand()),
    );
  }
}
