import type { IWriteRepository } from "@jsisques/ddd-kit/domain";
import type { NoteReportAggregate } from "@/contexts/note-reports/domain/aggregates/note-report/note-report.aggregate";
import type { NoteReportIdValueObject } from "@/contexts/note-reports/domain/value-objects/note-report-id/note-report-id.vo";

export const NOTE_REPORT_WRITE_REPOSITORY_TOKEN = Symbol(
  "NOTE_REPORT_WRITE_REPOSITORY_TOKEN",
);

export type INoteReportWriteRepository = IWriteRepository<
  NoteReportIdValueObject,
  NoteReportAggregate
>;
