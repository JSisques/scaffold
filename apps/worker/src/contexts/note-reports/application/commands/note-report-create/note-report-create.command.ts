import { Command } from "@jsisques/ddd-kit/application";
import { DateValueObject } from "@jsisques/ddd-kit/domain";
import { NoteReportIdValueObject } from "@/contexts/note-reports/domain/value-objects/note-report-id/note-report-id.vo";
import type { INoteReportCreateInput } from "./note-report-create.input";
import type { INoteReportCreateResult } from "./note-report-create.result";

export class NoteReportCreateCommand extends Command<INoteReportCreateResult> {
  // `id` is the one of the command itself.
  readonly noteReportId: NoteReportIdValueObject;
  readonly requestedAt: DateValueObject;

  constructor(input: INoteReportCreateInput) {
    super();
    this.noteReportId = new NoteReportIdValueObject(input.id);
    this.requestedAt = new DateValueObject(new Date(input.requestedAt));
  }
}
