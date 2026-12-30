import type { ICommandBus } from "@jsisques/ddd-kit/application";
import { COMMAND_BUS } from "@jsisques/nestjs-kit/cqrs";
import { Controller, HttpCode, Inject, Post } from "@nestjs/common";
import { ApiAcceptedResponse } from "@nestjs/swagger";
import { NoteReportRequestCommand } from "@/contexts/note-reports/application/commands/note-report-request/note-report-request.command";
import { NoteReportRequestedRestResponseDto } from "@/contexts/note-reports/transport/rest/dtos/note-report-requested-rest-response/note-report-requested-rest.response.dto";
import { NoteReportRestMapper } from "@/contexts/note-reports/transport/rest/mappers/note-report-rest/note-report-rest.mapper";
import { ApiProblems } from "@/core/openapi/api-problems.decorator";

@Controller("notes/reports")
export class NoteReportController {
  constructor(
    @Inject(COMMAND_BUS) private readonly commandBus: ICommandBus,
    private readonly mapper: NoteReportRestMapper,
  ) {}

  // Accepted: the worker builds it later.
  @Post()
  @HttpCode(202)
  @ApiAcceptedResponse({ type: NoteReportRequestedRestResponseDto })
  @ApiProblems(400, 413, 415, 503)
  async request(): Promise<NoteReportRequestedRestResponseDto> {
    return this.mapper.toRequestedResponse(
      await this.commandBus.dispatch(new NoteReportRequestCommand()),
    );
  }
}
