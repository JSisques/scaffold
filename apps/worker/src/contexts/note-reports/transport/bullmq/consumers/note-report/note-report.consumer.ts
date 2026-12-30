import type {
  ICommandBus,
  IJobHandler,
  IJobRun,
} from "@jsisques/ddd-kit/application";
import { COMMAND_BUS } from "@jsisques/nestjs-kit/cqrs";
import { QueueJob } from "@jsisques/nestjs-kit/jobs";
import { Inject, Injectable } from "@nestjs/common";
import {
  NOTE_REPORT_JOB,
  type NoteReportJobData,
} from "@repo/contracts/note-report";
import { NoteReportCreateCommand } from "@/contexts/note-reports/application/commands/note-report-create/note-report-create.command";
import { NoteReportAlreadyExistsException } from "@/contexts/note-reports/domain/exceptions/note-report-already-exists/note-report-already-exists.exception";

/** The example of a job that the api asks for. */
@QueueJob({ queue: NOTE_REPORT_JOB.queue, schema: NOTE_REPORT_JOB.data })
@Injectable()
export class NoteReportConsumer implements IJobHandler<NoteReportJobData> {
  constructor(@Inject(COMMAND_BUS) private readonly commands: ICommandBus) {}

  async run({
    id,
    data: { requestedAt },
  }: IJobRun<NoteReportJobData>): Promise<void> {
    try {
      await this.commands.dispatch(
        new NoteReportCreateCommand({ id, requestedAt }),
      );
    } catch (error) {
      // The job was delivered again and its report is there: it is done.
      if (!(error instanceof NoteReportAlreadyExistsException)) throw error;
    }
  }
}
