import type { ICommandBus } from "@jsisques/ddd-kit/application";
import { COMMAND_BUS } from "@jsisques/nestjs-kit/cqrs";
import { Inject, Injectable } from "@nestjs/common";
import { NOTE_REPORT_JOB } from "@repo/contracts/note-report";
import { NoteReportCreateCommand } from "@/contexts/note-reports/application/commands/note-report-create/note-report-create.command";
import { parseJobData } from "@/core/queue/parse-job-data";
import type { IQueueJob, IQueueJobRun } from "@/core/queue/queue-job";
import { QueueJob } from "@/core/queue/queue-job.decorator";

/** The example of a job that the api asks for. */
@QueueJob({ queue: NOTE_REPORT_JOB.queue })
@Injectable()
export class NoteReportConsumer implements IQueueJob {
  constructor(@Inject(COMMAND_BUS) private readonly commands: ICommandBus) {}

  async run({ id, data }: IQueueJobRun): Promise<void> {
    const { requestedAt } = parseJobData(NOTE_REPORT_JOB.schema, data);
    await this.commands.dispatch(
      new NoteReportCreateCommand({ id, requestedAt }),
    );
  }
}
