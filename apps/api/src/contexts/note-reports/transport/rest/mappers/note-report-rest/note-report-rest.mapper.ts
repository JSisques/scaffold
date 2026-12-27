import { Injectable } from "@nestjs/common";
import type { INoteReportRequestResult } from "@/contexts/note-reports/application/commands/note-report-request/note-report-request.result";
import type { NoteReportRequestedRestResponseDto } from "@/contexts/note-reports/transport/rest/dtos/note-report-requested-rest-response/note-report-requested-rest.response.dto";

@Injectable()
export class NoteReportRestMapper {
  toRequestedResponse(
    result: INoteReportRequestResult,
  ): NoteReportRequestedRestResponseDto {
    return { jobId: result.id };
  }
}
