import { Inject, Injectable } from "@nestjs/common";
import { NoteReportAlreadyExistsException } from "@/contexts/note-reports/domain/exceptions/note-report-already-exists/note-report-already-exists.exception";
import {
  type INoteReportWriteRepository,
  NOTE_REPORT_WRITE_REPOSITORY_TOKEN,
} from "@/contexts/note-reports/domain/repositories/note-report-write/note-report-write.repository";
import type { NoteReportIdValueObject } from "@/contexts/note-reports/domain/value-objects/note-report-id/note-report-id.vo";

@Injectable()
export class AssertNoteReportNotExistsService {
  constructor(
    @Inject(NOTE_REPORT_WRITE_REPOSITORY_TOKEN)
    private readonly reports: INoteReportWriteRepository,
  ) {}

  async execute(id: NoteReportIdValueObject): Promise<void> {
    if (await this.reports.findById(id)) {
      throw new NoteReportAlreadyExistsException({ id: id.value });
    }
  }
}
