import type { ICommandHandler, IClock } from "@jsisques/ddd-kit/application";
import { DateValueObject, NumberValueObject } from "@jsisques/ddd-kit/domain";
import { Inject } from "@nestjs/common";
import { CommandHandler } from "@jsisques/nestjs-kit/cqrs";
import { CLOCK_TOKEN } from "@/core/clock/clock-token.constants";
import {
  type INoteCounterPort,
  NOTE_COUNTER_PORT_TOKEN,
} from "@/contexts/note-reports/application/ports/note-counter/note-counter.port";
import {
  type INoteReportBuilderFactory,
  NOTE_REPORT_BUILDER_FACTORY_TOKEN,
} from "@/contexts/note-reports/domain/builders/note-report/note-report-builder.factory";
import {
  type INoteReportWriteRepository,
  NOTE_REPORT_WRITE_REPOSITORY_TOKEN,
} from "@/contexts/note-reports/domain/repositories/note-report-write/note-report-write.repository";
import { NoteReportCreateCommand } from "./note-report-create.command";
import type { INoteReportCreateResult } from "./note-report-create.result";

@CommandHandler(NoteReportCreateCommand)
export class NoteReportCreateHandler implements ICommandHandler<NoteReportCreateCommand> {
  constructor(
    @Inject(NOTE_COUNTER_PORT_TOKEN) private readonly notes: INoteCounterPort,
    @Inject(NOTE_REPORT_WRITE_REPOSITORY_TOKEN)
    private readonly reports: INoteReportWriteRepository,
    @Inject(NOTE_REPORT_BUILDER_FACTORY_TOKEN)
    private readonly builders: INoteReportBuilderFactory,
    @Inject(CLOCK_TOKEN) private readonly clock: IClock,
  ) {}

  async execute({
    noteReportId,
    requestedAt,
  }: NoteReportCreateCommand): Promise<INoteReportCreateResult> {
    // A job delivered again finds what it wrote.
    if (!(await this.reports.findById(noteReportId))) {
      const count = await this.notes.countCreatedUntil(requestedAt.value);
      await this.reports.save(
        this.builders
          .create()
          .withId(noteReportId)
          .withNoteCount(new NumberValueObject(count))
          .withRequestedAt(requestedAt)
          .withCreatedAt(new DateValueObject(this.clock.now()))
          .build(),
      );
    }
    return { id: noteReportId.value };
  }
}
